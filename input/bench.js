/* Model dimensions are synthetic and expressed in millimetres. */
(function(g){
 const jig={
   version:1, fps:24, end:480, pitch:7.6, gauge:16, thickness:.145, gate:[74,154],
   rollers:[
     ['A',-125,366,80,1,'供片盘','supply'],['C',-214,230,17,1,'入口轮','fixed'],
     ['D',-198,86,18,1,'左定轮','fixed'],['E',-65,52,14,1,'张紧轮','arm'],
     ['F',52,103,22,1,'下齿轮','fixed'],['G',92,200,18,-1,'片门导轮','gate'],
     ['H',161,232,19,1,'出口轮','fixed'],['B',104,366,43,1,'收片盘','takeup']
   ],
   eye:[-18,-9,0,9,18], arm:[-14,0,14],
   // Reference length in the lower span from D tangency to F tangency.
   span:[272,273],gateTol:1,stock:[
     ['mint','松绿','#196b66','#7cc4ac'],['wine','枣红','#8e403d','#e58e69'],['dusk','暮蓝','#344e79','#8ca9d6']
   ],
   lamps:[['soft','展柜光','#ffe7be',1.1],['white','检修光','#ffffff',1.5],['late','晚场光','#ffba75',.60]]
 };
 if(typeof module==='object'&&module.exports)module.exports=jig;
 else g.BenchData=jig;
})(globalThis);
