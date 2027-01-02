'use strict';
// Single source of truth for node creation, discovery, validation and desktop adapters.
const Registry=(()=>{
  const num = (label, value, min = 0, max = 100) => ({label, value, min, max});
  const color = (label, value) => ({label, value});
  const choice = (label, options) => ({label, value: options[0], options});
  const source = (title, params) => ({title, inputs: [], params});
  const effect = (title, params) => ({title, inputs: ['Surface'], params});
  const seed = num('Seed', 17, 0, 999999);
  const x = num('Center X', 50), y = num('Center Y', 50);
  const mix = num('Mix', 100);
  const angle=num('Angle',30,-180,180),ambient=num('Ambient',35);
  const lightColor=color('Light','#ffdb9c');
  const solid={angle,ambient,radius:num('Radius',35,1,70),x,y};
  const xyz={px:num('X × 100',0,-1000,1000),py:num('Y × 100',0,-1000,1000),pz:num('Z × 100',0,-1000,1000),
    rx:num('Rotation X °',0,-360,360),ry:num('Rotation Y °',0,-360,360),rz:num('Rotation Z °',0,-360,360),
    sx:num('Width %',100,0,800),sy:num('Length %',100,0,800),sz:num('Height %',100,0,800)};
  const types = {
    material3d:effect('3D Material',{u:num('Tile U %',100,-6400,6400),v:num('Tile V %',100,-6400,6400),
      du:num('Shift U %',0,-3200,3200),dv:num('Shift V %',0,-3200,3200),diffuse:num('Diffuse %',100,0,200),
      sampling:choice('Interpolation',['Pixel','Bilinear'])}),
    cylinder3d:{title:'3D Cylinder',inputs:['Side material'],params:{...xyz,sides:num('Sides',8,3,128),
      segments:num('Segments',1,1,64),caps:choice('End caps',['Off','On'])}},
    plane3d:{title:'3D Plane',inputs:['Material'],params:{...xyz,axis:choice('Normal',['Z','X','Y']),both:choice('Double sided',['Off','On'])}},
    box3d:source('3D Cube',{...xyz,color:color('Color','#ffffff')}),
    scene3d:{title:'3D Scene',inputs:['Object A','Object B'],params:{visible:choice('Include',['Both','A','B'])}},
    camera3d:{title:'3D Camera',inputs:['Scene or object'],params:{
      pitch:num('Elevation × 100',3000,-9000,9000),yaw:num('Azimuth × 100',4500,-36000,36000),
      roll:num('Roll °',0,-360,360),zoom:num('Zoom %',75,1,400),
      fx:num('Focus X × 100',0,-1000,1000),fy:num('Focus Y × 100',0,-1000,1000),fz:num('Focus Z × 100',0,-1000,1000),
      cull:choice('Cull',['None','CW','CCW']),cut:num('Alpha threshold %',0),
      projection:choice('Projection',['Orthographic','Perspective']),distance:num('Distance × 100',400,1,10000),
      fov:num('Field of view',60,10,120),pass:choice('Output',['Color','Normals','Depth'])}},

    iso_material:{title:'Textured isometric extrusion',inputs:['Footprint','Top','Height map','Wall'],params:{
      depth:num('Depth (px)',16,1,128),angle:num('Texture rotation',0,-180,180),base:num('Depth reference',0,0,128)}},
    textured_cube:{title:'Textured cube',inputs:['Top','Wall'],params:{pitch:num('Elevation',30,1,89),
      zoom:num('Zoom %',50,1,150),offset:num('Vertical shift',0,-100,100)}},
    polygon_wall:{title:'Polygon wall',inputs:['Wall','Floor'],params:{pitch:num('Elevation',30,1,89),
      zoom:num('Zoom %',80,1,150),scale:num('Scale %',100,1,200),sides:num('Sides',6,3,32),
      height:num('Height %',30,0,200),floorScale:num('Floor %',100,0,200),yaw:num('Azimuth',0,-180,180)}},
    smoke_domain:source('Smoke Domain',{width:num('Grid width',32,1,1024),height:num('Grid height',32,1,1024),
      step:num('Time step × 100',100,0,800),pressure:num('Pressure %',75),boundary:choice('Boundary',['Free','Wall','Wrap'])}),
    smoke_add:{title:'Add emitter',inputs:['Domain'],params:{x,y,radius:num('Radius %',20,1,100),
      rise:num('Rise',50,-100,100),drift:num('Horizontal speed',0,-100,100),amount:num('Density %',100,0,400),phase:num('Time',0)}},
    cache_frames:effect('Cache Array',{frame:num('Frame',0,0,119),source:choice('Input',['Live','Saved'])}),
    feedback_in:effect('Feedback input',{frame:num('Frame',0,0,119),mode:choice('Feedback',['On','Off'])}),
    frame_history:effect('Frame history',{mode:choice('Operation',['Loop','Hold','Maximum','Feedback']),
      frame:num('Frame',0,0,119),start:num('First frame',0,0,119),count:num('Samples',4,1,120),
      step:num('Frame spacing',1,1,120),decay:num('Feedback %',75)}),
    smoke_density:source('Smoke density',{x,y,radius:num('Source radius',12,1,100),rise:num('Rise',50,-100,100),phase:num('Time',0)}),
    strands:source('Strands',{x,y,rx:num('Radius X %',35,1,100),ry:num('Radius Y %',20,1,100),
      count:num('Count',128,1,2048),seed:num('Seed',14,0,999999),length:num('Length',8,1,128),phase:num('Time',0)}),
    flood_region:effect('Connected region',{x,y,tolerance:num('Tolerance',10)}),
    mask_mix:{title:'Masked adjustment',inputs:['Original','Adjusted','Mask'],params:{mix}},
    de_corner:effect('Remove sharp corners',{}),
    sprite_emitter:{title:'Sprite particles',inputs:['Sprite'],params:{phase:num('Time',0),seed,count:num('Count',4,1,256),
      x:num('Center X',50,-200,300),y:num('Center Y',50,-200,300),radius:num('Spread',25,0,200),size:num('Scale %',100,1,500)}},
    path_cloud:source('Path scatter',{seed:num('Seed',17,0,999999),count:num('Copies',12,1,256),size:num('Diameter',3,1,64),color:lightColor}),
    path_stroke:source('Path stroke',{width:num('Width',2,1,128),color:lightColor,end:num('Length %',100)}),
    radial_repeat:{title:'Radial copies',inputs:['Stamp'],params:{x,y,rx:num('Radius X %',35,0,200),
      ry:num('Radius Y %',35,0,200),angle:num('Stamp angle',0,-360,360),count:num('Copies',8,1,128),
      align:choice('Direction',['Fixed','Radial'])}},
    lookup:{title:'Colorize from image',inputs:['Surface','Gradient image'],params:{mix}},
    gear:source('Gear',{x,y,w:num('Half width %',45,1,200),h:num('Half height %',45,1,200),
      angle:num('Rotation',0,-3600,3600),sides:num('Teeth',12,3,96),inner:num('Bore %',50,0,100),
      tooth:num('Tooth half width %',12,1,100),height:num('Tooth height %',20,1,99),
      taper:num('Taper %',0,0,100),color:color('Fill','#ffffff')}),
    shader: effect('Shader',{mode:choice('Preset',['Vignette','Scanlines','RGB split']),strength:num('Strength',80)}),
    sphere: effect('3D sphere',solid),
    cube: effect('3D cube',solid),
    light: effect('Point light',{x,y,radius:num('Radius',65,1,200),power:num('Power',160,0,400),ambient,color:lightColor}),
    normal: effect('Normal map',{depth:num('Depth',4,1,32)}),
    relight: effect('Normal light',{angle,ambient,color:lightColor}),
    particles: source('Particles',{phase:num('Time',10),seed,count:num('Count',120,1,500),size:num('Size',1,1,10),
      gravity:num('Gravity',40,-100,100),radius:num('Spread',48,1,200),direction:num('Direction',0,-180,180),arc:num('Arc',360,1,360),x,y,color:lightColor}),
    life: effect('Game of Life',{steps:num('Steps',1,0,32),cut:num('Threshold',60),color:lightColor}),
    mask: {title:'Mask', inputs:['Surface','Matte'],params:{channel:choice('Use',['Alpha','Luminance','Inverse alpha','Inverse light'])}},
    transform: effect('Transform',{angle:num('Angle',0,-180,180),scale:num('Scale %',100,1,400),x:num('Center X',50,-200,300),y:num('Center Y',50,-200,300)}),
    ramp: effect('Gradient map',{a:color('Shadows','#272143'),b:color('Lights','#ffca8c'),mix}),
    threshold: effect('Threshold',{cut:num('Cutoff',50),a:color('Dark','#181524'),b:color('Light','#ffda87')}),
    hue: effect('Hue shift',{angle:num('Degrees',45,-180,180)}),
    tile: effect('Repeat',{cols:num('Columns',2,1,16),rows:num('Rows',2,1,16)}),
    wave: effect('Wave',{strength:num('Strength',4,0,64),period:num('Period',25,1,128),phase:num('Phase',0,0,360)}),
    stripes: source('Stripes',{dx:num('Offset X',0,-4096,4096),dy:num('Offset Y',0,-4096,4096),angle:num('Angle',45,-180,180),size:num('Width',5,1,64),a:color('First','#262638'),b:color('Second','#59548b')}),
    blur: effect('Box blur',{radius:num('Radius',2,1,16)}),
    sheet: effect('Sheet frame',{cols:num('Columns',4,1,16),rows:num('Rows',4,1,16),frame:num('Cell',0,0,255)}),
    combine_rgb:source('Combine RGB',{sampling:choice('Sample',['Channel value','Greyscale']),base:num('Base %',0)}),
    combine_hsv:source('Combine HSV',{space:choice('Color space',['HSV','HSL'])}),
    image: source('Image', {}),
    flat: source('Solid color', {color: color('Fill', '#ff9168')}),
    gradient: source('Gradient', {top: color('Start', '#443889'), bottom: color('End', '#ffaf77'),
      direction: choice('Direction', ['Down', 'Across', 'Diagonal', 'Radial'])}),
    shape: source('Shape', {shape: choice('Shape', ['Circle','Box','Diamond']),
      color: color('Fill', '#ffda87'), radius: num('Radius', 19, 1, 100), x, y}),
    checker: source('Checker', {size: num('Tile size', 8, 1, 64),
      a: color('First', '#262638'), b: color('Second', '#59548b')}),
    noise: source('Noise', {seed:num('Seed',17,0,999999), mode: choice('Channels', ['Gray','RGB'])}),
    ridge: source('Ridge', {color: color('Fill', '#272245'), level: num('Horizon', 65),
      height: num('Relief', 25), seed, trees: num('Pines', 25)}),
    blend: {title: 'Blend', inputs: ['Background','Foreground'], params: {
      mode: choice('Mode', ['Normal','Multiply','Screen','Add','Difference','Subtract','Divide','Minimum','Maximum',
        'Overlay','Hard light','Soft light','Exclusion','Linear burn','Linear light','Color burn','Color dodge','Pin light','Vivid light']),
      opacity: mix,alpha:choice('Alpha',['Composite','Keep background'])}},
    invert: effect('Invert', {mix, channel: choice('Channels',['RGB','Red','Green','Blue'])}),
    gray: effect('Greyscale', {mix}),
    adjust: effect('Color adjust', {brightness: num('Brightness', 0,-100,100),
      contrast: num('Contrast',0,-100,100), saturation: num('Saturation',100,0,200)}),
    poster: effect('Posterize', {levels: num('Levels', 5,2,32), mix}),
    dither: effect('Dither', {levels: num('Levels', 6,2,32), strength: num('Strength',65)}),
    junction: effect('Junction', {}),
    mirror: effect('Mirror', {axis: choice('Reflect', ['Left','Right','Top','Bottom','Flip X','Flip Y'])}),
    offset: effect('Offset', {dx: num('Horizontal', 8,-4096,4096), dy: num('Vertical', 0,-4096,4096),
      edge: choice('Edge', ['Wrap','Clear'])}),
    mosaic: effect('Pixelate', {size: num('Block size', 3,1,32)}),
    outline: effect('Outline', {position:choice('Position',['Outside','Inside','Middle','Outside · diamond']),color: color('Edge', '#181524'), width: num('Width',1,1,31)})
  };
  const fields=typeof module==='undefined'?Fields:require('./fields');
  const ports={
    originX:num('Origin X px',0,-2048,2048),originY:num('Origin Y px',0,-2048,2048),
    size:num('Size',40,1,2048),width:num('Width',34,1,2048),rate:num('Rate',3,-100,100),
    amount:num('Amount',8,-1000,1000),seed:num('Noise seed',2,0,999999),
    ...Object.fromEntries(fields.colors.map((c,i)=>['c'+i,color('Palette '+i,c)]))
  };
  types.pixel_stamp=source('Pixel stamp',{
    origin:choice('Origin',['Canvas center','Top left']),x:num('X px',0,-2048,2048),y:num('Y px',0,-2048,2048),
    mode:choice('Playback',['Fixed','Cycle','Seeded']),pose:num('First pose',0,0,31),hold:num('Frames per pose',1,1,3600),seed,
    ...Object.fromEntries(fields.colors.map((c,i)=>['c'+i,color('Palette '+i,c)]))
  });
  types.facet_map=source('Facet map',{
    origin:choice('Origin',['Canvas center','Top left']),x:num('Center X px',0,-2048,2048),y:num('Center Y px',0,-2048,2048),
    sides:num('Sides',8,3,16),radius:num('Radius × 10',75,5,320),table:num('Table %',50,1,99),
    crown:num('Crown × 10',32,1,320),depth:num('Depth × 10',95,1,320),band:num('Belt × 10',9,0,160),
    bevel:num('Bevel rad × 100',22,0,100),tilt:num('Tilt rad × 100',22,-157,157),
    yaw:num('Start °',0,-360,360),spin:num('Spin ° / cycle',0,-1440,1440),bob:num('Bob × 10',0,-320,320),
    lightX:num('Light X %',-55,-100,100),lightY:num('Light Y %',72,-100,100),lightZ:num('Light Z %',42,-100,100),
    gain:num('Diffuse %',100,0,200),reflection:num('Reflection %',60),sharpness:num('Shininess',18,1,200),specular:num('Specular %',60)
  });
  const motion3D={
    origin:choice('Origin',['Canvas center','Top left']),x:num('Center X px',0,-2048,2048),y:num('Center Y px',0,-2048,2048),
    bob:num('Bob × 10',0,-320,320),tilt:num('Tilt rad × 100',0,-157,157),roll:num('Roll rad × 100',0,-628,628),
    yaw:num('Yaw rad × 100',0,-628,628),rock:num('Rock rad × 100',0,-628,628),spin:num('Spin ° / cycle',0,-1440,1440)
  };
  const {lightX,lightY,lightZ,gain,reflection,sharpness,specular}=types.facet_map.params;
  types.cut_hull=source('Convex cuts',{...motion3D,extent:num('Clip radius px',32,1,128),lightX,lightY,lightZ,gain,reflection,sharpness,specular});
  types.path_light=effect('Projected paths',{...motion3D,clip:choice('Surface clip',['Alpha','Exclude color']),
    block:color('Skip color','#181524'),dim:color('Dim','#ffa838'),mid:color('Mid','#ffd890'),hot:color('Hot','#ffffff'),
    lower:num('Low Y px',-9,-256,256),span:num('Height px',22,1,512),width:num('Pulse width %',14,1,200),
    cycles:num('Pulses',2,1,24),start:num('Start %',-30,-300,300),travel:num('Travel %',170,-600,600),
    ambient:num('Base %',30),gain:num('Glow %',16,0,200)});
  types.math_field=source('Math field',{...ports,
    extentX:num('Half width px · 0 = full',0,0,2048),extentY:num('Half height px · 0 = full',0,0,2048)});
  types.field_filter=effect('Field filter',ports);
  const location={origin:choice('Origin',['Canvas center','Top left']),x:num('X px',0,-2048,2048),y:num('Y px',0,-2048,2048),
    align:choice('Align',['Pixel center','Corner','Row center','Column center'])};
  const lamp={radius:num('Falloff px',16,1,2048),color:color('Color','#ff6245'),
    intensity:num('Peak %',80,0,400),pulse:num('Pulse depth %',0),cycles:num('Cycles',1,0,30),phase:num('Phase °',0,-360,360)};
  types.radial_light=source('Radial light',{...location,...lamp});
  types.segment_light=source('Segment light',{...location,x2:num('End X px',24,-2048,2048),y2:num('End Y px',0,-2048,2048),...lamp});
  types.ring_light=source('Ring light',{...location,ring:num('Ring radius px',10,0,2048),...lamp});
  types.light_mask={title:'Light mask',inputs:['Surface','Matte'],params:{strength:num('Block %',100),
    channel:choice('Block with',['Alpha','Inverse alpha'])}};
  types.light_pass=effect('Light pass',{view:choice('View',['Composite','Base','Light','Flatten']),gain:num('Light gain %',100,0,400)});
  const particles=typeof module==='undefined'?Particle:require('./particle');
  particles.register({types,num,color,choice});
  const categories={
    'Particle behavior':['particle_emit','particle_motion','particle_bounce','particle_drift','particle_distance','particle_slide','particle_arc','particle_repeat','particle_rule','particle_fan','particle_band','particle_plot','particle_polar','particle_taper','particle_lobes','particle_metaballs','particle_ink','particle_volume','particle_paint','particle_disc'],
    'Generate':['pixel_stamp','math_field','strands','sprite_emitter','path_cloud','path_stroke','gear','image','flat','gradient','shape','checker','noise','ridge','stripes','particles'],
    'Composite':['junction','flood_region','de_corner','blend','mask','mask_mix','outline','blur','shader'],
    'Color':['field_filter','combine_rgb','combine_hsv','lookup','adjust','gray','hue','ramp','threshold','poster','dither','invert'],
    'Transform':['radial_repeat','transform','mirror','offset','mosaic','tile','wave','sheet'],
    '3D & light':['cut_hull','path_light','facet_map','radial_light','segment_light','ring_light','light_pass','light_mask','material3d','box3d','cylinder3d','plane3d','scene3d','camera3d','textured_cube','polygon_wall','iso_material','cube','sphere','normal','light','relight'],
    'Simulation':['smoke_domain','smoke_add','cache_frames','feedback_in','life','smoke_density','frame_history']
  };
  const mappings={
    node_combine_rgb:['combine_rgb',{base:[5,'unit']}],node_combine_hsv:['combine_hsv',{}],
    node_solid:['flat',{color:[1,'color']}],
    node_checker:['checker',{a:[4,'color'],b:[5,'color']}],
    node_noise:['noise',{seed:[1]}],
    node_blend:['blend',{opacity:[3,'unit']}],
    node_invert:['invert',{mix:[2,'unit']}],
    node_posterize:['poster',{levels:[3],mix:[13,'unit']}],
    node_outline:['outline',{width:[1],color:[2,'color']}],
    node_greyscale:['gray',{}],node_mirror:['mirror',{}],
    node_dither:['dither',{}],node_blur_box:['blur',{}],
    node_color_adjust:['adjust',{}]
  };

  const kernels=typeof module==='undefined'?Kernels:require('./kernels.js');
  kernels.register({types,categories,mappings,num,color,choice});
  types.bloom.params.strength=num('Strength %',50,0,400);
  types.shape_fast.params.angle=num('Angle',0,-360,360);
  // A desktop smear can reach half of the longest supported edge.
  types.smear.params.size=num('Size',8,1,512);
  types.glow.params.radius=num('Radius',2,1,128);
  types.bloom.params.radius=num('Radius',2,1,64);
  types.adjust.params.exposure=num('Exposure %',100,0,400);
  types.perlin.params.phase=num('Phase °',0,-3600,3600);
  // Keep required arity stable for PCM projects. Optional connected maps
  // travel with the ordinary dependency list, including worker/cache keys.
  types.combine_rgb.maps={red:[0,'Red'],green:[1,'Green'],blue:[2,'Blue'],alpha:[3,'Alpha'],base:[6,'Base value']};
  types.combine_hsv.maps={hue:[0,'Hue'],saturation:[1,'Saturation'],value:[2,'Value'],alpha:[3,'Alpha']};
  types.threshold.maps={mask:[4,'Mask'],bright:[13,'Brightness'],alpha:[14,'Alpha']};
  types.threshold.tracks={brightSoft:3,maskMix:5,alphaSoft:9};
  types.fxaa.maps={mask:[5,'Mask'],corner:[9,'Corner distance']};
  types.fxaa.tracks={corner:2,maskMix:6};
  types.random_shape.maps={uv:[3,'UV']};
  types.perlin.maps={scale:[10,'Scale'],mask:[12,'Mask'],uv:[16,'UV'],frequency:[18,'Octave scaling'],decay:[19,'Amplitude']};
  types.displace.maps={mask:[8,'Mask'],strength:[15,'Strength'],axis:[17,'Second axis'],uv:[22,'UV'],middle:[24,'Midpoint']};
  // Desktop socket IDs, checked against the GML catalog by controls.test.cjs.
  // Multi-surface effects and FXAA/Threshold have their own mask pipelines.
  const effectPorts={
    node_bevel:{active:7,mask:5,mix:6,invert:9},
    node_normal:{active:3},
    node_blend:{active:8},
    node_alpha_cutoff:{active:4,mask:2,mix:3,invert:5},
    node_alpha_grey:{active:1},
    node_average:{active:3,channel:4,mask:1,mix:2,invert:5},
    node_bw:{active:5,channel:6,mask:3,mix:4,invert:7},
    node_blobify:{active:1,channel:9,mask:5,mix:6,invert:7},
    node_bloom:{active:7,channel:8,mask:5,mix:6,invert:9},
    node_blur:{active:7,channel:8,mask:5,mix:6,invert:9},
    node_blur_box:{active:4,channel:5,mask:2,mix:3,invert:6},
    node_blur_contrast:{active:5,channel:6,mask:3,mix:4,invert:7},
    node_blur_directional:{active:5,channel:6,mask:3,mix:4,invert:7},
    node_blur_radial:{active:6,channel:7,mask:4,mix:5,invert:8},
    node_blur_simple:{active:8,channel:9,mask:6,mix:7,invert:10},
    node_blur_zoom:{active:8,channel:9,mask:6,mix:7,invert:10},
    node_chromatic_aberration:{active:3,mask:10,mix:11,invert:12},
    node_color_remove:{active:5,channel:7,mask:3,mix:4,invert:8},
    node_color_select:{active:5,channel:6,mask:1,mix:2,invert:3},
    node_color_adjust:{active:11,channel:15},
    node_color_replace:{active:9,channel:10,mask:7,mix:8,invert:11},
    node_colorize:{active:5,channel:7,mask:3,mix:4,invert:8},
    node_colors_replace:{active:6,mask:4,mix:5,invert:7},
    node_convolution:{active:5,channel:6,mask:3,mix:4,invert:7},
    node_curve:{active:7,channel:8,mask:5,mix:6,invert:9},
    node_de_stray:{active:2,mask:5,mix:6,invert:7},
    node_deblur:{active:1,channel:4,mask:2,mix:3,invert:5},
    node_dilate:{active:7,channel:8,mask:5,mix:6,invert:9},
    node_displace:{active:10},
    node_dither:{active:9,channel:10,mask:7,mix:8,invert:11},
    node_dither_diffuse:{active:3,channel:4,mask:1,mix:2,invert:5},
    node_edge_detect:{active:5,channel:6,mask:3,mix:4,invert:7},
    node_erode:{active:6,channel:7,mask:4,mix:5,invert:8},
    node_fxaa:{active:1},
    node_gamma_map:{active:2},
    node_glow:{active:7,mask:5,mix:6,invert:8},
    node_grain:{active:3,channel:4,mask:1,mix:2,invert:5},
    node_grey_alpha:{active:3},
    node_greyscale:{active:5,channel:6,mask:3,mix:4,invert:7},
    node_high_pass:{active:1,channel:4,mask:2,mix:3,invert:5},
    node_interlaced:{active:1,channel:4,mask:2,mix:3,invert:5},
    node_invert:{active:3,channel:4,mask:1,mix:2,invert:5},
    node_kuwahara:{active:1,channel:6,mask:3,mix:4,invert:7},
    node_level:{active:8,channel:9,mask:6,mix:7,invert:10},
    node_mirror:{active:3,channel:10,mask:6,mix:7,invert:8},
    node_mirror_polar:{active:3},
    node_outline:{active:11,mask:9,mix:10,invert:13},
    node_pixel_cloud:{active:8},
    node_pixel_math:{active:1},
    node_posterize:{active:5,mask:12,mix:13,invert:14},
    node_sdf:{active:1,channel:8,mask:9,mix:10,invert:11},
    node_shadow:{active:8,mask:6,mix:7,invert:9},
    node_smear:{active:5,channel:6,mask:3,mix:4,invert:7},
    node_spherize:{active:7,channel:8,mask:5,mix:6,invert:9},
    node_texture_remap:{active:2},
    node_threshold:{active:6},
    node_tonemap_ace:{active:3,channel:4,mask:1,mix:2,invert:5},
    node_twirl:{active:7,channel:8,mask:5,mix:6,invert:9},
    node_vignette:{active:1,mask:11,mix:12,invert:13},
    node_bend:{active:1},
    node_crop:{active:2},
    node_flip:{active:2,channel:3,mask:4,mix:5,invert:6},
    node_offset:{active:3,mask:4,mix:5,invert:6},
    node_padding:{active:4},
    node_polar:{active:3,channel:4,mask:1,mix:2,invert:7},
    node_scale:{active:4},
    node_skew:{active:8,channel:9,mask:6,mix:7,invert:10},
    node_transform:{active:11}
  };
  for(const [name,ports] of Object.entries(effectPorts)){
    if(ports.mask!=null){
      const spec=types[mappings[name][0]];
      spec.maps={...spec.maps,effectMask:[ports.mask,'Effect mask']};
    }
  }
  // These continuous controls retain subpixel precision between keyframes.
  types.perlin.tracks={lattice:2,rotation:11,frequency:14,decay:15,uvMix:17,input:21,output:22};
  types.random_shape.tracks={uvMix:4,range:6,offset:8,cut:11,cutSize:12,cutOffset:13,polar:14};
  types.recursive_subdiv.tracks={phase:2,hue:6,saturation:7,value:8,splits:13};
  types.displace.tracks={strength:3,middle:4,maskMix:9,uvMix:23,mix:27,angle:28};
  const schema=2;
  const effects=new Set(['sphere','cube','shader','light','normal','relight','particles','life']);
  for(const [category,list] of Object.entries(categories)){
    for(const id of list){
      const type=types[id];
      if(!type||type.category)throw Error('Invalid category entry '+id);
      Object.assign(type,{id,version:1,category,backend:kernels.has(id)?'kernel':effects.has(id)?'effects':'pixels'});
    }
  }
  for(const [name,[id,fields]] of Object.entries(mappings)){
    if(!types[id]||Object.keys(fields).some(k=>!types[id].params[k]))throw Error('Invalid adapter '+name);
  }
  for(const [id,spec] of Object.entries(types)){
    if(!spec.category)throw Error('Unlisted node '+id);
  }
  function freeze(value){
    if(!value||typeof value!=='object'||Object.isFrozen(value))return value;
    for(const v of Object.values(value))freeze(v);
    return Object.freeze(value);
  }
  const extended={perlin:{phase:0},adjust:{exposure:100},polygon_wall:{height:30,floorScale:100,yaw:0},stripes:{dx:0,dy:0},gradient_stops:{shift:0},outline:{position:'Outside'},blend:{alpha:'Composite'},sphere:{x:50,y:50},cube:{x:50,y:50},particles:{direction:0,arc:360}};
  // The pcm-1 envelope stays readable by 0.6. A missing revision denotes
  // the original schema. Never infer unknown future versions or mutate input.
  function migrate(doc){
    if(!doc||doc.format!=='pcm-1'||!Array.isArray(doc.nodes))throw Error('Invalid mobile project');
    const revision=doc.schema===undefined?1:doc.schema;
    if(revision!==1&&revision!==schema)throw Error('Unsupported project schema '+revision);
    // Older editors preserve the document metadata but create unversioned
    // nodes when a new effect is added after opening a schema 2 document.
    if(revision===schema&&doc.nodes.every(n=>n?.version!==undefined&&(!Object.hasOwn(extended,n.type)||Object.keys(extended[n.type]).every(k=>n.p?.[k]!==undefined))))return doc;
    return {...doc,schema,nodes:doc.nodes.map(n=>{
      if(!n||!Object.hasOwn(types,n.type))throw Error('Unknown node type');
      if(n.version!==undefined&&n.version!==1)throw Error('Unsupported node version');
      return {...n,version:1,p:{...extended[n.type],...n.p}};
    })};
  }
  return freeze({schema,types,categories,mappings,effectPorts,migrate});
})();
if(typeof module!=='undefined')module.exports=Registry;
