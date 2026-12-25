// Finish IDs are part of the asset recipe. Never derive them from a colour.
// Width/height are the area represented by one texture repeat, in metres.
// The eight mapped finishes in ID order are also the texture array layers.
export const finishes=[
 {name:'plaster',rough:.81},
 {name:'walnut veneer',width:1.8,height:1.8,rough:.4,scan:'walnut_veneer'},
 {name:'loop pile',width:.31478,height:.3901,rough:.94,scan:'wool_boucle'},
 {name:'woven linen',width:.27071,height:.2713,rough:.88,scan:'rough_linen'},
 {name:'brushed steel',width:.32,height:.32,rough:.285,metal:1},
 {name:'powder coat',width:.18,height:.18,rough:.385},
 {name:'concrete',width:2.08,height:2.08,rough:.66,scan:'concrete_floor'},
 {name:'soil',width:2,height:2,rough:.91,scan:'dirt'},
 {name:'bark',width:1,height:1,rough:.82,scan:'tree_bark_03'},
 {name:'leaf',rough:.61},
 {name:'glass',rough:.064,ior:1.51}
]
export const finish=Object.freeze({
 plaster:0,veneer:1,pile:2,linen:3,steel:4,powder:5,concrete:6,soil:7,bark:8,leaf:9,glass:10
})
const designate=id=>tint=>({finishID:id,tint})
export const veneer=designate(finish.veneer),pile=designate(finish.pile),linen=designate(finish.linen),
 steel=designate(finish.steel),powder=designate(finish.powder),concrete=designate(finish.concrete),
 soil=designate(finish.soil),bark=designate(finish.bark),leaf=designate(finish.leaf)
export const mapped=finishes.filter(f=>f.width)
export const tileSize=512
