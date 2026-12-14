// Building rows carry footprint centres, ridge lengths, spans and bearings
// in ground metres and radians. Wall heights and finishes are illustrative.
function realBuildings(rows){
  const byre={eave:6.1,rise:4.4,plinth:1.23,paint:'#ac4c4b',roof:'#bb907b',shade:'#391d25'};
  const dairy={eave:4.54,rise:3.21,plinth:.52,metal:true,roof:'#aaa9ab',paint:'#b35650',shade:'#55292d'};
  // The two houses and the L-shaped barns on either side of the first
  // junction use the palette of the painting, on their mapped footprints.
  const farm={
    5:['shed',{eave:2.53,rise:2.27,roof:'#9ba4a5',paint:'#a5aeab',glasshouse:true,plain:true}],
    10:['house',{eave:6.71,rise:3.34,roof:'#cda977',paint:'#fffdf7',chimneys:[-.56,.02,.42,.73],
      stackHeight:1.06,veranda:true,bays:7,doorBay:1,shade:'#a6bbc6'}],
    11:['barn',{...byre,raised:true,plain:true}],
    12:['barn',{...byre,hip:true,plain:true,roof:'#ba9d88'}],
    13:['shed',{metal:true,eave:2.83,rise:2.23,paint:'#c9574f',roof:'#8493a1',shade:'#46242a',vents:true}],
    14:['barn',{...byre,byre:true}],
    15:['barn',{...byre,hip:true,loft:true,roof:'#c7a38c'}],
    16:['shed',{eave:3.17,rise:2.39,metal:true,paint:'#c54d48',roof:'#a5a5a4',
      shade:'#401c22',chimneys:[-.56],stackHeight:.5,stable:true}],
    17:['house',{eave:6.21,rise:5.04,roof:'#dfaaa1',paint:'#fffefa',chimneys:[-.58,.54],
      stackHeight:.94,porch:true,bays:7,shade:'#7c94a4'}],
    18:['cottage',{white:true,paint:'#fff9f1',shade:'#728a9b',roof:'#965d53',chimneys:[-.36]}],
    19:['shed',{eave:2.78,rise:1.91,paint:'#7b4441',roof:'#c0745c',shade:'#412d30',granary:true}],
    20:['shed',{eave:2.28,rise:1.93,paint:'#604141',roof:'#927b74',shade:'#2c2229',plain:true,raised:true}],
    21:['barn',{...dairy,plain:true}],
    22:['shed',{...dairy,rise:1.1,plain:true}],
    23:['barn',{...dairy,returnWing:true}],
    24:['barn',{...dairy,bays:6,roof:'#9b8b83'}]
  };
  const timber=['#a94643','#ad5147','#a44645','#95433e','#ba554d','#81443c'];
  const tile=['#bb7e6b','#c6967a','#bf8572','#d59982','#ad7b6b','#8f7569','#a28e7c'];
  const tin=['#8d9099','#aa9e93','#a5a8ac','#95959a','#8896a3'];
  return rows.map(([x,y,l,m,ang,k])=>{
    const seed=Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(y*10),19349663);
    const r=rng(seed),colour=palette=>palette[Math.floor(r()*palette.length)];
    let kind,style;
    if(farm[k]){
      [kind,style]=farm[k];
    }else if(k===3){
      kind='barn';
      const metal=r()<.44;
      style={metal,eave:4.1+Math.min(1.7,m*.085)+r()*.55,rise:Math.min(4.9,m*(.23+r()*.09)),
        roof:colour(metal?tin:tile),paint:colour(timber),shade:'#4d262c',plinth:.4+r()*.87,
        bays:Math.max(3,Math.round(l/4.3)),plain:r()<.19,loft:l>14&&m>8&&r()<.27};
    }else if(k===4||k===6){
      kind='shed';
      const hall=k===6,metal=hall||r()<.62;
      style={metal,eave:hall?5.8:2.45+r()*.77,rise:Math.min(hall?4.3:2.94,m*(.22+r()*.105)),
        roof:colour(metal?tin:tile),paint:hall?'#c2b19b':colour(timber),shade:hall?'#636c6f':'#503033',
        plain:hall||l<4||r()<.28,vents:m>4&&r()<.34,granary:l>6&&r()<.19};
    }else if(k===2){
      kind='cottage';
      const white=r()<.67;
      style={white,paint:white?'#f9f5ea':colour(timber),shade:white?'#8498a4':'#482227',
        roof:colour(tile),chimneys:[-.4],plainCottage:m<5.6||l<8.5,rise:Math.min(3.5,m*.34)};
    }else{
      kind='house';
      const veranda=k===1&&l>=15&&r()<.55;
      const bays=l>18?7:l<12?3:5;
      style={veranda,porch:!veranda&&r()<.6,bays,doorBay:veranda?1:Math.floor(bays/2),
        eave:6.27+r()*.63,rise:Math.min(4.6,m*(.27+r()*.105)),chimneys:l>20?[-.63,0,.63]:[-.53,.53],
        roof:colour(tile),paint:colour(['#fffbf1','#faf7ee','#eadcbe','#fffefa']),shade:'#8397a5'};
    }
    return {x,y,l,m,z:y+Math.min(4,m*.5),kind,ang,seed,style};
  });
}
