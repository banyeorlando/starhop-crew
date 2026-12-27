import { treasures } from '../../../src/art/bay/frames.ts'
import { Brush, figure, ink, ivory, foam } from './paint.ts'

const palette = {
  k: ink,
  w: ivory,
  l: '#fff594',
  y: '#ffc744',
  o: '#ef7c25',
  r: '#ef3f49',
  c: '#ff8870',
  t: '#ad364e',
  b: '#5e3050',
  a: '#28e7dd',
  m: '#3db3d4',
  n: '#22619c',
  s: '#374785',
  g: '#8afd97',
  v: '#a067ec',
}
const stamp = (p: Brush, rows: string[]) => {
  p.stamp(
    palette,
    Math.round((32 - Math.max(...rows.map((row) => row.length))) / 2),
    Math.round((32 - rows.length) / 2),
    rows,
  )
}

function compass(p: Brush) {
  const { k, o, y, l, n, s, m, a, w } = palette
  p.oval(k, 16, 17, 13)
  p.oval(o, 16, 17, 12)
  p.oval(l, 16, 16, 11)
  p.oval(y, 16, 17, 11)
  p.oval(k, 16, 17, 10)
  p.oval(s, 16, 17, 9)
  p.oval(n, 16, 18, 8)
  for (let i = 0; i < 8; i++) {
    const { dot } = figure(p, 16, 17, 1, (i * Math.PI) / 4)
    dot(i % 2 ? m : a, 0, -8, 0.8)
    dot(w, 0, -11, 0.65)
  }
  const { fill } = figure(p, 16, 17, 1, 0.56)
  fill(k, [
    [0, -11],
    [-5, 0],
    [0, 11],
    [5, 0],
  ])
  fill('#ff534c', [
    [0, -9],
    [-4, 0],
    [4, 0],
  ])
  fill('#ff9760', [
    [0, -9],
    [-4, 0],
    [0, 0],
  ])
  fill(a, [
    [0, 9],
    [-4, 0],
    [4, 0],
  ])
  fill(foam, [
    [0, 9],
    [-4, 0],
    [0, 0],
  ])
  p.oval(k, 16, 17, 2)
  p.oval(l, 16, 17, 1)
  p.stamp(palette, 10, 1, [
    '....kkkkk....',
    '..kkwwwwwkk..',
    '.kwlwlllwllk.',
    'kwlywylywylwk',
    'klyoyoyoyoylk',
    '.koyoyoyoyok.',
    '..kkoylyokk..',
    '....kyyyk....',
    '.....kkk.....',
  ])
  p.glint(7, 10, w, 1)
}

function coral(p: Brush) {
  stamp(p, [
    '...........kk..............',
    '..........kwck....kkk......',
    '..........kcrk...kwlck.....',
    '...kk......krk...kcrrk.....',
    '..kwck....kcrk..kcrtk..kk..',
    '..kcrk....krrk.kcrtk..kwck.',
    '...krk.....krrkcrtk...kcrk.',
    '.kkkrrkkk..kcrrrtk....krk..',
    'kcwcrrcrk..krrrtk..kkkcrk..',
    'krrkrtrrkk.krrtk..kwccrrk..',
    '.kkkrtkrrkkcrrtk..krrrtk...',
    '...krt.krrcrrtk...krkkk.lk.',
    '..kkrtk.krrrrtk...krk..kwck',
    '.kwcrtk..ktrrtkkkkcrk..krrk',
    '.krrrtk.kktrrcrrrrrrkkkrtk.',
    '..kkrttkcrrrrtkkkktrrrrtk..',
    '...ktrrrrtrrtk....kkkkkk...',
    '....kkkkkcrrtk.............',
    '......kkkrrrrtkk....kk.....',
    '...kkkggaannrkkgkkaagak....',
    '..kaanmnnknaaggggnnnnnnk...',
    '.kkkkkkkkkkkkkkkkkkkkkkkk..',
    '.kwllllllyyyyyyyyyyyyyyyk..',
    '.koyyyyyyyyyyyyyyyyyyyook..',
    '..kkkkkkkkkkkkkkkkkkkkkk...',
    '...knmaammnnlyynnnnsssk....',
    '...ksnmaamnywwlynnssssk....',
    '....knnmmnnnylynnssssk.....',
    '....klyyyyyyyyyyyyyook.....',
    '.....kkkkkkkkkkkkkkkk......',
  ])
}

function kite(p: Brush) {
  stamp(p, [
    '.........kkkkkk............',
    '......kkklwlyyykk..........',
    '..kkkkwwlllyyyyookk........',
    '.kwwwcccyykkkyyyoork.......',
    '.kwcrrrccowwwkyyorrk.......',
    '.kcrrrcrrkwkwwkorrtrk......',
    '.kcrrlrrrrkkwkkrrrrrk..kk..',
    '.kcrryrrrrrkkrrlyrrrkkkck..',
    '..kcryyrrrrrryyryrrrllcck..',
    '..krrrylyyyyllrrryyrlrrtk..',
    '...krrrccrrrccrrrtyltktk...',
    '....kwcrrrcrrrrtrrttkkk....',
    '....kwwllccccrrrtttkk......',
    '.....klllyyrrttttkk........',
    '......kkkkkwylllkk..kkkkk..',
    '.......kkk.kkwwlykkkcccrrk.',
    '.......kwk..klyyyrrccrrrtk.',
    '....kkkkrk..kyoorrrrtttkk..',
    '...kccctkk..krtkrrttkkk....',
    '..krrrkk....krtkkktk.......',
    '..krkk.....krrk..krk.......',
    '.kok......krrtk..krrkk.....',
    '.kk......kctk.k...krrrkk...',
    '........kcrk.......kttrrk..',
    '........krk.........kkkrkk.',
    '.........kk............kk..',
  ])
}

function feather(p: Brush) {
  stamp(p, [
    '....................kkkkk.',
    '................kkkklwwwlk',
    '..............kkwwwlllyylk',
    '.............kwllllyyyyyok',
    '............kylyyyyyyoyyok',
    '.............klyylyyolyyok',
    '.........kkkkllylllolyyok.',
    '........kwwlywwlloolyyook.',
    '.......kwllylllyolyyookk..',
    '.......klyyolyyolyyook....',
    '........klyyoyolyyookk....',
    '......kkkkyyyolyyyyoook...',
    '.....kwwllyyolyyooookk....',
    '.....klyylyolyyooook......',
    '.....klyoyolyyooork.......',
    '......kyoolyyorrrk........',
    '......koylyooookk.........',
    '.....kkylyoooook..........',
    '...kklyyyyyyokk...........',
    '..kwlykssskyok............',
    '.kwyknmwmnskok............',
    '.klykmwaamnskok...........',
    '.kyyknmaamnkkk............',
    '.koyoknmmnkok.............',
    '..kyooksskok..............',
    '.koyyooooook..............',
    'kookkkkkkkk...............',
    '.kk.......................',
  ])
}

function watch(p: Brush) {
  const { k, s, n, m, a, y, l, w } = palette
  for (let i = 0; i < 6; i++) {
    const x = 16 + i * 2,
      y = 6 - Math.round(Math.sin((i * Math.PI) / 7) * 3)
    p.oval(k, x, y, 2)
    p.oval(l, x, y, 1)
  }
  p.rect(k, 11, 2, 8, 7)
  p.rect(m, 12, 3, 6, 4)
  p.rect(foam, 13, 3, 3, 3)
  p.oval(k, 15, 18, 12)
  p.oval(s, 15, 18, 11)
  p.oval(m, 15, 17, 10)
  p.oval(a, 15, 17, 9)
  p.oval(k, 15, 18, 9)
  p.oval(n, 15, 18, 8)
  p.oval('#3bc7bf', 15, 19, 7)
  p.oval('#b3ffe0', 15, 20, 6)
  for (let i = 0; i < 8; i++) {
    const { dot } = figure(p, 15, 18, 1, (i * Math.PI) / 4)
    dot(w, 0, -7, 0.8)
  }
  p.line(k, 14, 12, 14, 18, 2)
  p.line(k, 14, 17, 19, 14, 2)
  p.oval(k, 15, 18, 2)
  p.oval(y, 15, 18, 1)
  p.glint(26, 14, l, 2)
  p.glint(7, 10, w, 1)
}

function journal(p: Brush) {
  stamp(p, [
    '....kkkkkkkkkkkkkkkkkk...',
    '...koylyyyyyyyyyyyyoook..',
    '..kwlkkkkkkkkkkkkkkkyyok.',
    '.koykcccccccccccccrrkkok.',
    '.klbkwrrccccccccccrrrkook',
    '.koykrkrrrrrrrrrrrrtkkyok',
    '.klbkrrokrrrrkkrrrrttkyok',
    '.klbkrrokrrrkwwkrrrttkyok',
    '.koykrrokrrrklwkrkrttkyok',
    '.klbkrrokrkrrkkrrrrttkyok',
    '.klbkrrokrkllllllkrttkyok',
    '.koykrrokrkrrllrrkrttkyok',
    '.klbkrrokrkrrllrrkrttkyok',
    '.klbkrroklkrrllrrklttkyok',
    '.koykrrokllrrllrrllttkyok',
    '.klbkrrokrllrllrllrttkyok',
    '.klbkrrokrrollllorrttkyok',
    '.koykrrokrtrrllrrrtttkyok',
    '.klbkrrkkrttrrrrttttkkyok',
    '.klbkrttrtttttttttttyyyok',
    '.koykkkkkkkkkkkkkkkkkkyok',
    '.kykwwwwwwwwwwwkkwwwwwokk',
    '.kkklylyyyyyyyknmklyyyyk.',
    '..kklwwwwwwwwwkmaklllllk.',
    '...kkkkkkkkkkkkaaakkkkkk.',
    '..............kmnmk......',
    '..............kk.kk......',
  ])
}

function beacon(p: Brush) {
  stamp(p, [
    '........kkkkk........',
    '.......klywylk.......',
    '......klk...kyk......',
    '......kok...kok......',
    '......kkyyyoykk......',
    '.....kwlylllyyok.....',
    '....kyyllwwllyyok....',
    '...kolllwwlllyyyok...',
    '..kolkkkkkkkkkkkyok..',
    '.klyksnavwvanmnkyyok.',
    'kolyksnavwwvamnsklyk.',
    '.kkkyknmvaaamnskokkk.',
    '...klknmvaaanvnkok...',
    '...klknvawwwavnkok...',
    '...klkmmwwwwwmnkok...',
    '...klkmmwwwllmnkok...',
    '...klknvawwwavnkok...',
    '...klknmvawavvnkok...',
    '...klknmvvavvnnkok...',
    '...kykksnnnnsskkok...',
    '..kylykkkkkkkkkyyok..',
    '.klwlyyyyyyyyyyyyook.',
    '.kookkkkkkkkkkkkoook.',
    '..kyolyyywwlyyyoyok..',
    '...kkyoywwwwyoykkk...',
    '.....kkkkllkkkk......',
    '.........kk..........',
  ])
  p.glint(4, 10, foam, 2)
  p.glint(27, 21, ivory, 1)
}

function chart(p: Brush) {
  stamp(p, [
    '...kkkkkkkkkkkkkkkkkkkkkk..',
    '..kllyyyyyyyyyyyyyyyyyyyyk.',
    '.kwlllwwlllllllllllllllkyyk',
    '.klkwkkwwlllllllllllllykoyk',
    '.kokoyklllyyyyyyyyyyyykkok.',
    '..kykkkwlyyyywwwwwwwlyykk..',
    '...kkokwllymmwwwwwlllyyk...',
    '....kokwllaaaaamwwltllyk...',
    '....kokwlgaaammmwltttlyk...',
    '....kolwlggaaammwlltllyk...',
    '....kolwlllgnmmmltttlyyk...',
    '....kolwlllggmmllblllyyk...',
    '....kolwlltllgwllllllyyk...',
    '....kolwltktllbblyyrryyk...',
    '....kolwlltlllwlllyrryyk...',
    '....kolwllllbbwwlyryyryk...',
    '....kolwlllwwaawyyrrryyk...',
    '...kkkkkkkkkkkkkkkkkkkkkk..',
    '..kwlllllllllllllllllyyyyk.',
    '.klykkwwwwwwwwwwwwwlllllyyk',
    '.kokoykyyyyyyyyyyyyyyyykyyk',
    '..koyyoooooooooooooooooyok.',
    '...kkkkkkkkkkkkkkkkkkkkkk..',
  ])
  const { line } = figure(p, 21, 18)
  line(
    '#c32e47',
    [
      [-2, -2],
      [2, 2],
    ],
    2,
  )
  line(
    '#c32e47',
    [
      [-2, 2],
      [2, -2],
    ],
    2,
  )
}

export function prizes() {
  const painters = {
    port: compass,
    garden: coral,
    climb: kite,
    nest: feather,
    grotto: watch,
    wreck: journal,
    reef: beacon,
    eye: chart,
  }
  const p = new Brush(256, 32)
  treasures.forEach((id, i) => {
    p.ctx.save()
    p.ctx.translate(i * 32, 0)
    painters[id](p)
    p.ctx.restore()
  })
  p.write('treasures')
}
