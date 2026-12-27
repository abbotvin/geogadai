// Случайные имена игроков на поле.
const FIRST = 'Артём,Иван,Максим,Даниил,Кирилл,Егор,Тимур,Руслан,Марк,Лев,Lucas,Mateo,Marco,Luca,Hugo,Leo,Noah,Oscar,Diego,Pedro,Rafael,Bruno,Emil,Jonas,Karim,Amadou,Kofi,Kenji,Milan,Stefan'.split(',');
const LAST = 'Орлов,Беляев,Лебедев,Громов,Зайцев,Петров,Соколов,Тарасов,Морозов,Крылов,Ефимов,Чернов,Costa,Meyer,Silva,Rossi,Novak,Santos,Moreau,Jensen,Garcia,Berg,Keller,Romero,Bianchi,Dubois,Lopes,Diallo,Mensah,Traore,Sato,Park,Kovac,Horvat,Larsen,Vargas,Duarte,Fontana,Weiss,Okafor'.split(',');
export function randomNames(n) {
  const l = [...LAST].sort(() => Math.random() - .5);
  // кириллица к кириллице, латиница к латинице
  return Array.from({ length: n }, (_, i) => { const last = l[i % l.length], ru = /[а-я]/i.test(last), f = FIRST.filter(x => /[а-я]/i.test(x) === ru); return { first: f[Math.random() * f.length | 0], last }; });
}
