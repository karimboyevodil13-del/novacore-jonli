// O'zbekcha matn yordamchilari: normallashtirish, son so'zlari, ovoz uchun matn. DOM'siz.
const CYR = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"yo",ж:"j",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"x",ц:"ts",ч:"ch",ш:"sh",щ:"sh",ъ:"",ы:"i",ь:"",э:"e",ю:"yu",я:"ya",ў:"o",қ:"q",ғ:"g",ҳ:"h" };
const ONES = ["nol","bir","ikki","uch","to'rt","besh","olti","yetti","sakkiz","to'qqiz"];
const TENS = ["","o'n","yigirma","o'ttiz","qirq","ellik","oltmish","yetmish","sakson","to'qson"];
const APOS = /['’‘ʻʼ`´]/g;

/** Kichik harf, kirill→lotin, apostrofsiz (nutq tanish apostrofni turlicha qaytaradi). */
export const fold = s => String(s).toLowerCase().replace(/[а-яёўқғҳ]/g, c => CYR[c] ?? c).replace(APOS, "");

const VALUE = new Map();
ONES.forEach((w, i) => VALUE.set(fold(w), i));
TENS.forEach((w, i) => i && VALUE.set(fold(w), i * 10));
VALUE.set("yuz", 100).set("ming", 1000);
const NUM = new RegExp(`^(${[...VALUE.keys()].join("|")})(ta|da|ga|dagi|inchi|nchi)?$`);
const NOT_NUM = new Set(["birga", "yuzda", "yuzga"]);

/** So'zlarga ajratadi, ketma-ket son so'zlarini raqamga yig'adi. raw — foydalanuvchi aytgan asl shakl. */
export function tokenize(text) {
  const words = String(text).replace(/[-–—]/g, " ").replace(/[.,!?;"«»()]+(?=\s|$)|(?<=^|\s)["«(]+/g, " ").split(/\s+/).filter(Boolean);
  const out = [];
  let run = null;
  const flush = () => { if (run) { out.push({ raw: run.raw.join(" "), n: String(run.value) + run.suffix }); run = null; } };
  for (const raw of words) {
    const n = fold(raw), m = NOT_NUM.has(n) ? null : NUM.exec(n);
    if (!m) { flush(); out.push({ raw, n }); continue; }
    const v = VALUE.get(m[1]), low = run ? run.value % 1000 : 0;
    const joins = run && (v === 1000 ? run.value < 1000 && run.value > 0
      : v === 100 ? low > 0 && low < 10
      : v >= 10 ? low % 100 === 0 && run.value > 0
      : v > 0 && low % 10 === 0 && run.value > 0);
    if (!joins) { flush(); run = { value: v, raw: [raw], suffix: "" }; }
    else {
      run.value = v === 1000 ? run.value * 1000 : v === 100 ? run.value - low + low * 100 : run.value + v;
      run.raw.push(raw);
    }
    if (m[2]) { run.suffix = m[2]; flush(); }
  }
  flush();
  return out;
}
export const normalize = text => tokenize(text).map(t => t.n).join(" ");

export function numberWords(n) {
  n = Math.trunc(n);
  if (n < 0) return "minus " + numberWords(-n);
  if (n < 10) return ONES[n];
  const join = (head, rest) => rest ? head + " " + numberWords(rest) : head;
  if (n < 100) return join(TENS[Math.floor(n / 10)], n % 10);
  if (n < 1000) return join((n < 200 ? "" : ONES[Math.floor(n / 100)] + " ") + "yuz", n % 100);
  if (n < 1e6) return join(numberWords(Math.floor(n / 1000)) + " ming", n % 1000);
  if (n < 1e9) return join(numberWords(Math.floor(n / 1e6)) + " million", n % 1e6);
  return join(numberWords(Math.floor(n / 1e9)) + " milliard", n % 1e9);
}

/** Ekrandagi matndan o'qiladigan matn: raqamlar o'zbekcha so'zga aylanadi, turkcha ovoz uchun imlo moslanadi. */
export function speakable(text, voiceLang = "uz") {
  let s = String(text).replace(APOS, "'")
    .replace(/(\d{1,2}):(\d\d)/g, (_, h, m) => numberWords(+h) + (+m ? " " + (+m < 10 ? "nol " : "") + numberWords(+m) : ""))
    .replace(/(\d+),(\d)/g, (_, a, b) => numberWords(+a) + " butun " + numberWords(+b))
    .replace(/\d+/g, d => numberWords(+d));
  if (/^tr/i.test(voiceLang)) s = s.toLowerCase().replace(/j/g, "c").replace(/sh/g, "ş").replace(/ch/g, "ç").replace(/g'/g, "ğ").replace(/o'/g, "ö")
    .replace(/'/g, "").replace(/x/g, "h").replace(/q/g, "k").replace(/w/g, "v");
  return s;
}
