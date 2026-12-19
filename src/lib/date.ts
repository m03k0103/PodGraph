/**
 * 日本標準時 (Asia/Tokyo) 基準の YYYY-MM-DD 文字列を返す。
 */
export function getTodayJst(date: Date = new Date()): string {
  return date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}
