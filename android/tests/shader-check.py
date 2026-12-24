"""Check mobile passes against the repository's original fragment programs on Mesa."""
import base64
import ctypes as C
import json
import os
from pathlib import Path
import re
import subprocess
import sys

# This harness runs in CI only. All shaders and input fixtures are local.
os.environ['EGL_PLATFORM'] = 'surfaceless'
os.environ['LIBGL_ALWAYS_SOFTWARE'] = '1'
egl = C.CDLL('libEGL.so.1')
gl = C.CDLL('libGL.so.1')
P, I, F = C.c_void_p, C.c_int, C.c_float
RGBA, TEX, BYTE = 0x1908, 0x0DE1, 0x1401


def init(w, h):
    for name in ('eglGetDisplay', 'eglCreateContext', 'eglCreatePbufferSurface'):
        getattr(egl, name).restype = P
    display = P(egl.eglGetDisplay(None))
    assert egl.eglInitialize(display, None, None)
    config, count = P(), I()
    # Pbuffer, OpenGL and 8 bits per color component.
    opts = (I*13)(0x3033,1,0x3040,8,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
    assert egl.eglChooseConfig(display, opts, C.byref(config), 1, C.byref(count)) and count.value
    assert egl.eglBindAPI(0x30A2)
    context = P(egl.eglCreateContext(display, config, None, (I*3)(0x3098,2,0x3038)))
    surface = P(egl.eglCreatePbufferSurface(display, config, (I*5)(0x3057,w,0x3056,h,0x3038)))
    assert context and surface and egl.eglMakeCurrent(display, surface, surface, context)
    gl.glDisable(0x0BD0)  # GL_DITHER
    gl.glViewport(0,0,w,h)
    gl.glGetString.restype = C.c_char_p
    print('Reference GL renderer', gl.glGetString(0x1F01).decode())


def compile_shader(kind, code):
    handle = gl.glCreateShader(kind)
    gl.glShaderSource(handle, 1, C.byref(C.c_char_p(code.encode())), None)
    gl.glCompileShader(handle)
    ok = I()
    gl.glGetShaderiv(handle, 0x8B81, C.byref(ok))
    if not ok.value:
        log = C.create_string_buffer(4096)
        gl.glGetShaderInfoLog(handle, len(log), None, log)
        raise RuntimeError(log.value.decode())
    return handle


def program(file):
    vertex = """#version 120
    attribute vec2 xy;
    varying vec2 v_vTexcoord;
    varying vec4 v_vColour;
    void main(){gl_Position=vec4(xy,0.,1.);v_vTexcoord=(xy+1.)*.5;v_vColour=vec4(1.);}"""
    header = """#version 120
    uniform sampler2D gm_BaseTexture;
    """
    # GameMaker inserts its base sampler and strips editor-only regions.
    fragment = header + re.sub(r'(?m)^\s*#(?:end)?(?:region|pragma).*$', '', file.read_text('utf-8-sig'))
    result = gl.glCreateProgram()
    for kind, source in [(0x8B31, vertex), (0x8B30, fragment)]:
        shader = compile_shader(kind, source)
        gl.glAttachShader(result, shader)
        gl.glDeleteShader(shader)
    gl.glBindAttribLocation(result, 0, b'xy')
    gl.glLinkProgram(result)
    ok = I()
    gl.glGetProgramiv(result, 0x8B82, C.byref(ok))
    if not ok.value:
        log = C.create_string_buffer(4096)
        gl.glGetProgramInfoLog(result, len(log), None, log)
        raise RuntimeError(log.value.decode())
    return result


def render(file, row, w, h):
    handle = program(file)
    gl.glUseProgram(handle)
    textures = (I*2)()
    gl.glGenTextures(2, textures)
    for i, data in enumerate(row['images']):
        pixels = base64.b64decode(data)
        assert len(pixels) == w*h*4
        gl.glActiveTexture(0x84C0+i)
        gl.glBindTexture(TEX, textures[i])
        for param in (0x2800, 0x2801):
            gl.glTexParameteri(TEX, param, 0x2600)
        if row['shader'] in ('sh_smear', 'sh_chromatic_aberration'):
            # A projected UV of exactly 1.0 addresses the last texel.
            for param in (0x2802, 0x2803):
                gl.glTexParameteri(TEX, param, 0x812F)  # GL_CLAMP_TO_EDGE
        gl.glTexImage2D(TEX, 0, RGBA, w, h, 0, RGBA, BYTE, pixels)
    for key, value in row['uniforms'].items():
        loc = gl.glGetUniformLocation(handle, key.encode())
        if loc < 0:
            raise RuntimeError(f'{key} missing in {file}')
        if isinstance(value, list):
            n = len(value)
            array = (F*n)(*value)
            if key == 'gradient_color':
                gl.glUniform4fv(loc, n//4, array)
            elif key == 'gradient_time':
                gl.glUniform1fv(loc, n, array)
            elif n in (2,3,4):
                getattr(gl, f'glUniform{n}fv')(loc, 1, array)
            else:
                gl.glUniform1fv(loc, n, array)
        elif key in ('opacity','angle','threshold','seed','itrScaling','itrAmplitude','progress','size','resolution','smoothness'):
            gl.glUniform1f(loc, F(value))
        else:
            gl.glUniform1i(loc, value)
    corners = (F*8)(-1,-1,1,-1,-1,1,1,1)
    gl.glEnableVertexAttribArray(0)
    gl.glVertexAttribPointer(0, 2, 0x1406, 0, 0, corners)
    gl.glDrawArrays(5, 0, 4)
    out = C.create_string_buffer(w*h*4)
    gl.glReadPixels(0,0,w,h,RGBA,BYTE,out)
    assert gl.glGetError() == 0, file
    gl.glDeleteTextures(2, textures)
    gl.glDeleteProgram(handle)
    return out.raw


if __name__ == '__main__':
    here = Path(__file__).resolve().parent
    root = Path(sys.argv[1]) if len(sys.argv)>1 else here.parents[1]/'shaders'
    batch = json.loads(subprocess.check_output(['node', here/'shader-inputs.cjs']))
    w,h = batch['width'],batch['height']
    init(w,h)
    passed = 0
    rendered = {}
    for row in batch['cases']:
        name = row['shader']
        path = root/name/(name+'.fsh')
        # Chain desktop outputs independently from the corresponding mobile passes.
        for i, node in enumerate(row.get('inputs', [])):
            if node in rendered:
                row['images'][i] = rendered[node]
        ref = render(path, row, w, h)
        if 'node' in row:
            rendered[row['node']] = base64.b64encode(ref)
            name += ' node ' + str(row['node'])
        actual = base64.b64decode(row['output'])
        assert len(ref)==len(actual)
        error = [abs(a-b) for a,b in zip(ref,actual)]
        passed += not any(error)
        print(name, 'differing bytes', sum(e!=0 for e in error), 'max error', max(error), flush=True)
    print(passed, 'exact out of', len(batch['cases']))
    if passed != len(batch['cases']) or not rendered:
        raise SystemExit('Desktop shader parity failed')
