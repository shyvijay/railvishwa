import {CascadedShadowGenerator,Matrix,Vector3,type DirectionalLight,type TransformNode} from '@babylonjs/core';
// The train stands still here and the land moves past it. The engine keeps the grid of the shadow map still for a moving
// camera, which is the wrong way round for this scene: the grid would slide over the trees and the ground, and their
// shadows would crawl and flicker at speed. This keeps the grid fixed to the land instead.
type Inner={_computeMatrices():void;_numCascades:number;_mapSize:number;_transformMatrices:Matrix[];_projectionMatrices:Matrix[];_viewMatrices:Matrix[];_transformMatricesAsArray:Float32Array};
/** How far, in clip space, to move a shadow map so that a point of the land falls on a whole texel. */
export const settle=(at:number,size:number)=>{const t=at*size/2;return (Math.round(t)-t)*2/size;};
export class SteadyShadows extends CascadedShadowGenerator{
 constructor(private land:TransformNode,size:number,light:DirectionalLight){super(size,light);
  const self=this as unknown as Inner,compute=self._computeMatrices.bind(this),move=new Matrix(),p=new Vector3();
  self._computeMatrices=()=>{compute();for(let i=0;i<self._numCascades;i++){const t=self._transformMatrices[i];Vector3.TransformCoordinatesToRef(this.land.position,t,p);
    Matrix.TranslationToRef(settle(p.x,self._mapSize),settle(p.y,self._mapSize),0,move);const q=self._projectionMatrices[i];q.multiplyToRef(move,q);self._viewMatrices[i].multiplyToRef(q,t);t.copyToArray(self._transformMatricesAsArray,i*16);}};}
}
