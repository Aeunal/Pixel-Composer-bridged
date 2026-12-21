'use strict';
// Own one independent evaluation cache per viewport/export job.
class Execution {
  constructor(){this.cache=new Map();}
  evaluate(document,frame,targets=[document.output]) {
    const renderer=typeof module==='undefined'?Engine:require('./engine.js');
    const motion=typeof module==='undefined'?Motion:require('./motion.js');
    return renderer.render(motion.sample(document,frame),this.cache,targets);
  }
  clear(){this.cache.clear();}
}
if(typeof module!=='undefined')module.exports=Execution;
