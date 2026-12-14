/* Lund from the air. The coordinates mark ground level in the 1080 x 898
   reference. Keep each roof, wing and chimney in 3D for changing light. */
function placeHomesteads(sc,pt){
  const add=(kind,x,y,l,m,ang,style)=>{
    const p=pt(x,y);
    sc.items.push({...p,z:p.y+(style.depth??Math.min(4,m*.5)),l,m,kind,ang,seed:101*x+239*y,style});
  };
  // North side of the lane. Four stacks, a white stable door and two
  // perpendicular wings meeting at the valley of the long cattle house.
  add('house',390,353.5,13.9,9.05,-.715,{
    bedtime:22+4/60,eave:6.53,rise:2.74,roof:'#cda977',paint:'#ffffff',chimneys:[-.52,.05,.44,.76],stackHeight:1.03,
    porch:false,veranda:true,bays:7,doorBay:1,shade:'#a6bbc6'
  });
  add('shed',508,288,10.4,6.57,-.713,{
    eave:3.13,rise:2.24,roof:'#a5a5a4',metal:true,paint:'#cb4d46',shade:'#401c22',chimneys:[-.56],stackHeight:.46,stable:true
  });
  const cattle={eave:6.05,rise:3.94,roof:'#b68c73',paint:'#a74b4e',plinth:1.25,bays:6,shade:'#311b24'};
  add('barn',697,286.5,27.5,10.6,.753,{...cattle,byre:true});
  add('barn',711.5,325,21.25,10.85,-.77,{...cattle,hip:true,bays:5,loft:true,roof:'#c7a38c',shade:'#341e24'});

  // Small farm behind the ponds, and the two cottages on the eastern lane.
  add('shed',329,507,11.1,3.62,-.724,{
    eave:1.87,rise:1.55,roof:'#7f8fa1',metal:true,paint:'#d55146',shade:'#48252b',plain:true,plinth:0
  });
  add('cottage',534,540,6.7,5.55,-.665,{
    eave:2.74,rise:1.16,roof:'#cb7362',paint:'#684848',shade:'#342429',chimneys:[-.32],stackHeight:.69,plainCottage:true
  });
  add('shed',505,584,8.2,5.6,-.677,{
    eave:1.96,rise:1.66,roof:'#788d9c',metal:true,paint:'#d15f52',shade:'#46242a',vents:true,plinth:.04
  });
  add('cottage',826,452,6.2,4.8,.73,{
    eave:2.54,rise:1.26,roof:'#8b594a',white:true,paint:'#faf2e5',shade:'#69869a',chimneys:[],plainCottage:true
  });
  add('cottage',815,475,6.65,4.9,-.72,{
    eave:2.86,rise:1.31,roof:'#8c5749',white:true,paint:'#fff9f1',shade:'#69869a',chimneys:[-.32],endDoor:true
  });
  add('house',699,569,15.2,10.7,.771,{
    bedtime:22+41/60,eave:5.86,rise:6.12,roof:'#dfaaa1',paint:'#ffffff',chimneys:[-.6,.54],stackHeight:.91,porch:true,shade:'#7190a1'
  });
  add('shed',687,635,5.3,5,.69,{
    eave:2.07,rise:1.79,roof:'#8c7573',paint:'#544040',shade:'#2c2229',plain:true,raised:true,chimneys:[-.64],stackHeight:.55
  });

  // The south barn has a shorter return and a silver roof.
  const stable={eave:4.17,rise:3.08,roof:'#a6a7a8',paint:'#b75d58',plinth:.55,metal:true};
  add('barn',494,751,7.9,7.1,.747,{...stable,rise:1.95,bays:5,returnWing:true,depth:4.8});
  add('barn',583,745.5,26.8,9.75,-.724,{...stable,bays:7,plain:true,shade:'#5b322f'});
  add('shed',351,761,5.25,5.1,-.715,{
    eave:2.2,rise:2.14,roof:'#e89e64',paint:'#cc6157',plinth:.75,granary:true
  });

  // The edge of the neighbouring farm and the glazed growing house.
  add('barn',4,614,20,8.6,-.785,{...cattle,bays:5,plain:true,hip:true,plinth:1.25,shade:'#613736',roof:'#ba9d88'});
  add('barn',8,575,22.4,10.5,.785,{...cattle,plain:true,raised:true,shade:'#311d21'});
  add('cottage',287,812,5.55,4.55,.697,{
    eave:3.39,rise:.62,roof:'#8d8283',white:true,paint:'#fffef1',chimneys:[.16],plainCottage:true,plinth:1.04
  });
  add('shed',178,881,39,5.6,-.722,{
    eave:2.66,rise:1.74,roof:'#9ba4a5',paint:'#a5aeab',glasshouse:true,plain:true
  });

  // Beyond the west edge, the wings in the painting enclose a farmyard.
  add('house',-252,617,12.8,8.1,-.58,{
    eave:5.25,rise:3.28,roof:'#b5927f',paint:'#fffdf4',chimneys:[-.62,.34],
    veranda:true,bays:5,shade:'#91a4aa'
  });
  // The west house belongs to the same mapped yard as the two barn wings.
  // Only the endless landscape adds a new holding at the eastern bend.
  if(worldSeed===HYBRID)return;
  add('shed',-135,658,8.9,5.3,-.64,{
    eave:2.55,rise:1.62,roof:'#9d9b92',paint:'#b55149',plain:true,metal:true
  });
  // A second holding on the eastern bend, above the road to the river.
  add('house',1493,150,14.3,9.7,-.67,{
    eave:6.07,rise:3.94,roof:'#d0a177',paint:'#fffdf5',chimneys:[-.56,.51],
    porch:true,bays:6,shade:'#8da4af'
  });
  add('barn',1659,22,23.7,10.1,-.66,{...stable,roof:'#ac9285',shade:'#4a2930',metal:false,bays:7});
  add('shed',1444,66,10.1,5.92,.76,{
    eave:2.72,rise:1.87,metal:true,roof:'#94999e',paint:'#c14e42',plinth:.32,vents:true
  });
}
