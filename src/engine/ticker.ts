// The time the 3D world animates by, in milliseconds. While a film is made, each frame sets it, so the film runs evenly however long a frame takes to draw.
let fixed:number|null=null;
export const ticker={now:()=>fixed??performance.now(),set(ms:number|null){fixed=ms;}};
