export function stamp(minutes: number) {
  return new Date(minutes * 60000).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  })
}
export const knownStatus: Record<string, [string, string]> = {
  new: ['Новый', 'Жаңа'],
  accepted: ['Принят', 'Қабылданды'],
  cooking: ['Готовится', 'Дайындалуда'],
  ready: ['Готов', 'Дайын'],
  courier: ['У курьера', 'Курьерде'],
  done: ['Завершён', 'Аяқталды'],
  cancelled: ['Отменён', 'Бас тартылды'],
}
