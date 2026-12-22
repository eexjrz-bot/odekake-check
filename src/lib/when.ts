// 日時を「今日 10:30」「昨日 18:05」「12月3日 9:00」のような、ふだんの言葉にする

const pad = (n: number) => String(n).padStart(2, "0");

/** その日の0時 */
function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function formatWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const time = `${d.getHours()}:${pad(d.getMinutes())}`;
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days === 0) return `今日 ${time}`;
  if (days === 1) return `昨日 ${time}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${time}`;
}

/** 日にちだけを「今日」「昨日」「12月3日」のようにする */
export function formatDay(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days === 0) return "今日";
  if (days === 1) return "昨日";
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
