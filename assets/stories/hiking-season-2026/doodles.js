// Field Story: the 2026 hiking season. Line drawings for the left margin, one for a trip. Each drawing shows
// a thing that the text of that trip names. The drawings are decoration: the article does not need them.
// Each value is SVG markup for a 200 by 170 drawing.

const rain = (drops) => drops.map(([x, y]) => `M${x} ${y}l-6 14`).join('');
const tent = 'M18 142Q40 62 100 54Q160 62 182 142M6 144L194 142M100 54Q84 98 92 142M100 54Q120 102 126 142M30 112L8 136M170 112L192 134';
const bottle = (x) => `M${x - 14} 156L${x - 14} 70Q${x - 14} 58 ${x - 6} 54L${x - 6} 40L${x + 6} 40L${x + 6} 54Q${x + 14} 58 ${x + 14} 70L${x + 14} 156Z`
  + `M${x - 7} 40L${x - 7} 32L${x + 7} 32L${x + 7} 40M${x - 14} 92Q${x} 85 ${x + 14} 92`;
const slab = (y) => `M50 ${y}Q50 ${y - 8} 100 ${y - 8}Q150 ${y - 8} 150 ${y}Q150 ${y + 8} 100 ${y + 8}Q50 ${y + 8} 50 ${y}`;

export const DOODLES = {
  // A loaded bicycle.
  'mount-kenya-january': '<circle cx="50" cy="118" r="31"/><circle cx="152" cy="118" r="31"/>'
    + '<path d="M50 118L82 72L134 68L94 118ZM82 72L94 118M134 68L152 118M134 68L130 52M119 51Q132 45 143 54M81 72L78 61M67 62L90 59M88 77L125 74L100 106ZM70 60Q46 50 40 64Q50 76 72 68"/>',
  // A swimmer in the pool.
  'ngare-ndare': '<circle cx="92" cy="92" r="10"/>'
    + '<path d="M104 96Q124 66 142 92M18 110Q33 100 48 110T78 110M112 112Q127 102 142 112T172 112M38 132Q53 122 68 132T98 132T128 132T158 132M60 150Q75 141 90 150T120 150"/>',
  // A tent.
  mukogodo: `<path d="${tent}"/>`,
  // The tall trees on the perimeter path.
  karura: '<path d="M50 160L54 32M62 160L60 32M96 160L98 16M110 160L106 16M146 160L148 42M156 160L154 42M32 46Q20 12 56 8Q92 12 80 46M76 30Q66 -6 102 -10Q138 -6 128 30M126 56Q116 24 152 20Q186 24 176 56M18 162L186 160"/>',
  // The stove and a mug of tea.
  'lake-michaelson': '<path d="M72 152Q70 124 78 118L122 118Q130 124 128 152ZM92 118L92 110L108 110L108 118M78 110L78 50L122 50L122 110ZM75 50L125 50M78 64L122 64M78 98L122 98M122 62Q144 64 142 82Q140 96 122 94'
    + 'M90 40Q84 32 90 24Q96 16 90 8M102 42Q96 32 102 24Q108 16 102 6M113 40Q108 32 113 25M150 152L148 124L178 124L176 152ZM178 130Q192 132 190 140Q188 148 177 146"/>',
  // The summit and its board.
  'point-lenana': '<path d="M8 158L52 86L70 106L104 32L126 72L142 58L192 158M92 58L100 68L108 56L116 66M104 32L104 12M95 10L116 10L116 20L95 20Z"/>',
  // The backpack.
  'elephant-hill': '<path d="M60 152Q52 152 54 134L60 62Q62 42 100 40Q138 42 140 62L146 134Q148 152 140 152ZM58 74Q100 88 142 74M74 106L126 106L128 140L72 140ZM100 82L100 106M88 40Q100 24 112 40M54 122Q40 102 56 72M146 122Q160 102 144 72"/>',
  // Pancakes.
  gatamaiyu: `<ellipse cx="100" cy="142" rx="72" ry="12"/><path d="${slab(130)}${slab(116)}${slab(102)}${slab(88)}M72 86Q100 74 128 86M130 88Q136 102 130 108M88 64Q82 54 88 46M108 62Q102 52 108 42"/>`,
  // Three litres of water.
  suswa: `<path d="${bottle(50)}${bottle(100)}${bottle(150)}"/>`,
  // A tent in the rain.
  satima: `<path d="${tent}${rain([[30, 20], [60, 8], [92, 24], [122, 6], [152, 22], [178, 10], [46, 42], [142, 44], [16, 52], [188, 48]])}"/>`,
  // Rain on the way down.
  kilimambogo: `<path d="M50 82Q30 82 32 64Q34 48 54 50Q60 26 88 30Q104 16 124 32Q150 28 154 52Q174 54 170 72Q168 84 150 82Z${rain([[60, 98], [84, 104], [108, 98], [132, 104], [150, 98], [70, 128], [96, 134], [120, 128], [142, 134]])}"/>`,
};
