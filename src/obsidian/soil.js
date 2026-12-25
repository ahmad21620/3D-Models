// Coordinates are in district units. Half extents include the actual
// 0.52 curb return. The deck, pool, jetty and paved plots are kept clear.
const pads=[[3,-10,17.95,14],[-33,12,11.5,8.5],[2,24,11.5,8.5],[37,-3,11.5,8.5],
  [-32.5,27,3.54,5.1],[-21.25,9,.75,2],[37,4,8.5,1.94]]
export function clearance(x,z){
 let d=Math.min(54-Math.abs(x),38-Math.abs(z),Math.max(x+48,-3-z),Math.max(x+16,25-z),
   Math.abs(x-22)-2.025,Math.max(Math.abs(x+19)-2.025,z-25),
   Math.max(Math.abs(z-9)-2.525,-21-x),Math.abs(z+28)-2.025)
 for(const [u,v,w,h] of pads)d=Math.min(d,Math.max(Math.abs(x-u)-w,Math.abs(z-v)-h))
 return d
}
export const fieldWidth=108,fieldHeight=76,tile=1024
export const clusterSize=18
export const clamp=x=>Math.min(1,Math.max(0,x))
function stroke(x,z,points){
 let near=Infinity
 for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[u,v]=points[i]
   const dx=u-a,dz=v-b,f=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz))
   const X=x-a-dx*f,Z=z-b-dz*f
   near=Math.min(near,X*X+Z*Z)
 }
 return Math.sqrt(near)
}
const paths=[
 [[1.8,11.48],[1.73,12.42],[1.3,13.07],[1.13,13.97],[1.28,15.55]],
 [[-20.92,-9.6],[-21.77,-9.71],[-23.07,-10.4],[-25.05,-10.7],[-27.8,-10.52],[-30.4,-9.5]],
 [[-20.89,20.04],[-21.4,20.92],[-23.2,21.68],[-25,22.58],[-29.62,23.41]],
 [[-4,-23.93],[-3.72,-24.68],[-3.34,-25.17],[-3.2,-26.06]],
 [[24.01,12.48],[25.16,12.96],[26.8,14.55],[27.24,16.3],[27.94,19],[29.21,21.6]]
]
export const footpath=(x,z)=>Math.min(...paths.map(p=>stroke(x,z,p)))
