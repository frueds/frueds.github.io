export const defaults = Object.freeze({
  immortal: false,
  freezeGranny: false,
  freezeGrandpa: false,
  freezeSlendrina: false,
  speed: 1,
  bright: false,
});

export function sanitize(value) {
  const out = { ...defaults };
  if (!value || typeof value !== 'object') return out;
  for (const key of Object.keys(defaults)) {
    if (typeof defaults[key] === 'boolean' && typeof value[key] === 'boolean') out[key] = value[key];
  }
  if ([1, 1.5, 2, 3].includes(value.speed)) out.speed = value.speed;
  return out;
}

export const features = [
  { key: 'immortal', tab: 0, label: 'Бессмертие', detail: 'Блокировка подтверждённых обработчиков урона' },
  { key: 'speed', tab: 0, label: 'Скорость', detail: 'Множитель передвижения: 1 / 1.5 / 2 / 3' },
  { key: 'freezeGranny', tab: 1, label: 'Заморозить Granny', detail: 'Приостановить обновление поведения' },
  { key: 'freezeGrandpa', tab: 1, label: 'Заморозить Grandpa', detail: 'Приостановить обновление поведения' },
  { key: 'freezeSlendrina', tab: 1, label: 'Заморозить Slendrina', detail: 'Приостановить обновление поведения' },
  { key: 'bright', tab: 2, label: 'Светлая сцена', detail: 'Повышенное фоновое освещение, без тумана' },
];
