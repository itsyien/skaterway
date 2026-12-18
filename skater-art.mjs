// One drawing for the directory, profile and editor. No photos or user-supplied markup.
export const helmets = ['#f23842','#2874ef','#14bfab','#a06af6','#ffb82b','#f8fcff'];
export function defaultStyle(id) {
  let seed = 0;
  for (const c of id) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
  return `${seed % helmets.length}${Math.floor(seed / helmets.length) % 4}0`;
}

const ink = '#0a1e38';
const goggles = [
  // Wraparound ice shield
  `<path fill="#40defb" d="M34 48Q61 40 88 42Q91 55 82 62L74 56Q66 67 45 64Z"/>
   <path fill="#1b73c7" stroke="none" d="M40 53Q64 51 87 45L82 59L74 53Q64 64 47 62Z"/>
   <path fill="white" stroke="none" d="M51 46L60 45L49 59L45 55ZM64 45L68 44L54 60Z"/> `,
  // Split racing lenses
  `<path fill="#fafcff" d="M34 46Q58 40 87 40Q94 45 85 60Q80 65 74 57L71 54Q64 69 43 64Z"/>
   <path fill="#b18bff" d="M41 49L68 45Q65 63 47 60ZM75 45L86 44Q86 56 82 57Z"/>
   <path stroke="white" stroke-width="2.6" d="M49 54L54 49M55 55L61 49"/> `,
  // Round amber goggles
  `<path d="M62 50L79 48"/><ellipse cx="81" cy="50" rx="9" ry="12" fill="#ffb027"/>
   <circle cx="54" cy="53" r="15" fill="#ffbc32"/><circle cx="54" cy="53" r="11" fill="#ff8432" stroke-width="2"/>
   <path stroke="white" d="M47 52Q48 47 54 46M79 47L82 44"/>`,
  // Angular mirrored glasses
  `<path fill="#ff4b85" d="M32 46L90 40L86 58L78 60L72 50L65 61L45 64Z"/>
   <path fill="#921958" stroke="none" d="M43 53L66 50L63 59L46 61ZM78 49L87 45L84 56L80 57Z"/>
   <path stroke="white" stroke-width="2.5" d="M47 55L53 48M53 56L60 48M82 49L85 45"/>`
];
const accessories = [
  '',
  `<path fill="currentColor" d="M21 33L18 12Q20 7 43 19ZM58 16Q69 5 76 8L75 26Z"/>
   <path fill="#ff9faf" stroke="none" d="M24 25L23 15L34 19ZM65 16L72 12L71 20Z"/>`,
  `<path fill="white" d="M31 55Q15 53 10 31L32 40L39 54Q22 68 16 49Z"/>
   <path stroke="#659bd3" stroke-width="2.5" d="M18 40L30 46M22 51L31 53"/>`,
  `<path fill="#f42c41" d="M23 32Q27 12 51 7Q73 3 87 27L70 22L75 35Z"/>
   <path fill="#aa1838" stroke="none" d="M36 31Q44 16 62 14L53 23L70 29Z"/>
   <path fill="white" d="M20 41Q12 36 22 28Q40 15 72 20Q84 22 79 32Q43 28 20 41Z"/>
   <circle fill="white" cx="87" cy="29" r="8"/>`
];
const pictures = new Map();
export function picture(style, category) {
  const ponytail = category === 'F';
  const key = ponytail ? style + 'F' : style;
  if (pictures.has(key)) return pictures.get(key);
  const [helmet, lens, trim] = style;
  const shell = helmets[helmet];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" color="${shell}">
    <rect width="100" height="100" fill="#ddebfa"/>
    <path fill="currentColor" opacity=".18" d="M0 0H100V100H0Z"/>
    <path fill="white" opacity=".62" d="M0 58L100 18V29L0 69ZM0 73L100 33V37L0 77Z"/>
    <g stroke="${ink}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
      ${ponytail ? `<path fill="#354d70" d="M24 59C6 49 15 69 8 70Q20 79 23 67L25 63Z"/>
      <path fill="none" stroke="#89a8cc" stroke-width="2.4" d="M16 63Q16 68 13 70"/>
      <path fill="currentColor" stroke-width="2.5" d="M15 57L19 54L25 59L20 65L16 63Z"/>` : ''}
      <path fill="currentColor" d="M6 101Q9 85 36 78L60 76Q81 80 93 101Z"/>
      <path fill="white" stroke="none" d="M12 100L36 82L45 83L24 100ZM69 84L76 87L86 100H80Z"/>
      <path fill="${ink}" d="M33 66L65 78L62 101H41L30 80Z"/>
      <path fill="#253c5c" d="M22 45L82 38Q87 57 80 74L72 85Q68 90 57 86L31 72Z"/>
      <path fill="${ink}" stroke="none" d="M35 58L60 67L73 56L80 71L70 85L52 78Z"/>
      <path stroke="#8faccc" stroke-width="2.4" d="M63 71L59 76M69 71L65 77M75 71L71 77"/>
      <path fill="currentColor" d="M18 54C10 33 24 14 48 13Q77 11 86 41Q55 42 36 60L31 69Z"/>
      <path fill="${ink}" opacity=".25" stroke="none" d="M18 44Q37 32 53 35L23 50L35 59L31 65L19 53Z"/>
      <path fill="none" stroke="white" stroke-width="4" d="M26 33Q34 20 50 20"/>
      <path d="M60 22L66 27M68 20L74 26"/>
      <path fill="white" d="M19 48L46 42L45 55L24 60Z"/>
      <circle cx="31" cy="58" r="10" fill="currentColor"/>
      <circle cx="31" cy="58" r="4" fill="white" stroke-width="2.5"/>
      ${goggles[lens]}
      ${accessories[trim]}
    </g></svg>`;
  const src = 'data:image/svg+xml;base64,' + btoa(svg);
  pictures.set(key,src);
  return src;
}
