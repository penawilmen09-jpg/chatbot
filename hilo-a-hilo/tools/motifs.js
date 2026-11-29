/* Original cross-stitch drawings for Hilo a Hilo.
   '.' is background (filled with a colour per level). The first eight are the
   drawings of version 1.x and keep their own colours (level 1-8). */
module.exports={
  originals:[
    {name:'Corazón',map:['bbbbbbbbbb','bbRRbbRRbb','bRRRRRRRRb','bRRRRRRRRb','bRRRRRRRRb','bbRRRRRRbb','bbbRRRRbbb','bbbbRRbbbb','bbbbbbbbbb']},
    {name:'Hongo',map:['bbbbbbbbbbb','bbbbRRRbbbb','bbRRRWRRRbb','bRRWRRRRWRb','bRRRRRRRRRb','bRRRRWRRRRb','bbbbWWWbbbb','bbbWWWWWbbb','bbbbWWWbbbb','GGGGGGGGGGG','gGGgGGGgGGg']},
    {name:'Cactus',map:['bbbbbbbbbbbb','bbbbbGGbbbbb','bbbbGGGGbbbb','bGGbGgGGbbbb','bGGbGGgGbGGb','bGGbGGGGbGGb','bGGGGgGGbGGb','bbGGGGGGGGbb','bbbbGGgGbbbb','bbbbGGGGbbbb','bbOOOOOOOObb','bbbOOOOOObbb','bbbOOOOOObbb','bbbbOOOObbbb']},
    {name:'Pez',map:['BBBBBBBBBBBBBB','BBbBBYYYYBBBBB','BBBOOOOOOOBBBB','BBOOWOOWOOOBOO','BOOWKOOWOOOOOB','BOOOOOOWOOOOBB','BBOOOOOWOOOOOB','BBBOOOOOOOBBOO','BBbBBYYYBBBBBB','BBBBBBBBBBbBBB']},
    {name:'Casa',map:['bbbbbbbbbbbbb','bbbbbbRbbbYYb','bbbbbRRRbbYYb','bbbbRRRRRbbbb','bbbRRRRRRRbbb','bbRRRRRRRRRbb','bbbWWWWWWWbbb','bbbWBBWWWWbbb','bbbWBBWKKWbbb','bbbWWWWKKWbbb','bbbWWWWKKWbbb','GGGGGGGGGGGGG','gGGgGGgGGgGGg']},
    {name:'Flor',map:['bbbbbbbbbbbb','bbbbPPPPbbbb','bbbPPPPPPbbb','bbPPPYYPPPbb','bbPPYYYYPPbb','bbPPYYYYPPbb','bbPPPYYPPPbb','bbbPPPPPPbbb','bbbbbGGbbbbb','bGGbbGGbbbbb','bGGGbGGbGGGb','bbGGGGGGGGbb','bbbbbGGbbbbb','KKKKKKKKKKKK']},
    {name:'Cohete',map:['VVWVVVVVVVWV','VVVVVRRVVVVV','VVVVRRRRVVVV','VVVVWWWWVVWV','VWVVWbbWVVVV','VVVVWbbWVVVV','VVVVWWWWVVVV','VVVVWWWWVVVV','VVVRWWWWRVVV','VVRRWWWWRRVV','VVRRVOOVRRVV','VVVVOYYOVVVV','VWVVVYYVVVWV','VVVVVOOVVVVV','VVVVVVVVVVVV']},
    {name:'Tortuga',map:['TTTTTTTTTTTTT','TTTTTTTTTTTTT','TTTTGGGGGTTTT','TTTGgGgGgGTTT','TTGgGgGgGgGTT','TGGGGGGGGGGGT','TOTGTTTTTGTOO','TOOTTTTTTTTOK','TTTTTTTTTTTOO','YTTTYTTTTTYTT','YYTYYYTTTYYYT']},
  ],
  extra:[
    {name:'Estrella',map:['.....Y.....','....YYY....','....YYY....','YYYYYYYYYYY','.YYYYYYYYY.','..YYYYYYY..','...YYYYY...','..YYYYYYY..','..YYY.YYY..','.YYY...YYY.','.YY.....YY.']},
    {name:'Luna',map:['...WWWW...','.WWWWW..Y.','.WWWW.....','WWWW......','WWWW......','WWWW...Y..','WWWW......','.WWWW.....','.WWWWW....','...WWWW...']},
    {name:'Gato',map:['.K.......K.','.KK.....KK.','.KKKKKKKKK.','KKKKKKKKKKK','KKYKKKKKYKK','KKKKKPKKKKK','KKKKKKKKKKK','.KKKKKKKKK.','..KKKKKKK..','...KK.KK...']},
    {name:'Pino',map:['.....G.....','....GGG....','...GGGGG...','....GGG....','...GGGGG...','..GGGGGGG..','...GGGGG...','..GGGGGGG..','.GGGGGGGGG.','....KKK....','....KKK....']},
    {name:'Barco',map:['.....W......','.....WW.....','.....WWW....','.....WWWW...','.....WWWWW..','.....K......','KKKKKKKKKKKK','.KKKKKKKKKK.','..KKKKKKKK..','BBBBBBBBBBBB']},
    {name:'Globo',map:['...RRRR...','..RRYYRR..','.RRYYYYRR.','.RRYYYYRR.','.RRYYYYRR.','..RRYYRR..','...RYYR...','....KK....','....KK....','...KKKK...','...KKKK...']},
    {name:'Taza',map:['...........','..W.W.W....','...W.W.....','PPPPPPPP...','PPPPPPPPPP.','PPPPPPPP.P.','PPPPPPPP.P.','PPPPPPPPPP.','.PPPPPP....','KKKKKKKKK..']},
    {name:'Hoja',map:['.......GG.','.....GGGG.','...GGGGGG.','..GGGGgGG.','.GGGGgGGG.','.GGGgGGG..','.GGgGGG...','.GgGGG....','.gGG......','g.........']},
    {name:'Sol',map:['.....Y.....','.Y...Y...Y.','..Y.....Y..','....OOO....','...OOOOO...','YY.OOOOO.YY','...OOOOO...','....OOO....','..Y.....Y..','.Y...Y...Y.','.....Y.....']},
    {name:'Cerezas',map:['......gg..','.....g.g..','....g...g.','...g....g.','..g.....g.','.RR....RR.','RRRR..RRRR','RRRR..RRRR','RRRR..RRRR','.RR....RR.']},
    {name:'Corona',map:['Y....Y....Y','YY..YYY..YY','YYY.YYY.YYY','YYYYYYYYYYY','YYRYYBYYRYY','YYYYYYYYYYY','YYYYYYYYYYY']},
    {name:'Diamante',map:['...TTTTT...','..TTbTbTT..','.TTbTTTbTT.','TTTTTTTTTTT','.TTbTTTbTT.','..TTbTbTT..','...TTbTT...','....TTT....','.....T.....']},
    {name:'Ancla',map:['.....N.....','....N.N....','.....N.....','..NNNNNNN..','.....N.....','.....N.....','.....N.....','N....N....N','NN...N...NN','.NN..N..NN.','..NNNNNNN..','....NNN....']},
    {name:'Mariposa',map:['MM.......MM','MMM.....MMM','MPMM.K.MMPM','MMMMMKMMMMM','.MMMMKMMMM.','..MMMKMMM..','.MMMMKMMMM.','MMPMMKMMPMM','MMMM...MMMM','.MM.....MM.']},
    {name:'Paraguas',map:['.....C.....','...CCCCC...','..CCCCCCC..','.CCCCCCCCC.','CCCCCCCCCCC','C.C.CKC.C.C','.....K.....','.....K.....','.....K.....','..K..K.....','...KK......']},
    {name:'Helado',map:['...PPPP...','..PPPPPP..','.PPPWPPPP.','.PPPPPPWP.','.WWWWWWWW.','..AAAAAA..','..AAKAAA..','...AAAA...','...AKAA...','....AA....','....AA....','.....A....']},
  ],
};
