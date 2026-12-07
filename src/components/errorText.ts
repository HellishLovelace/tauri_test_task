/** Human-readable description of an `AppError.kind` from Rust (see src-tauri/src/error.rs). */
export function describeErrorKind(kind: string): string {
  switch (kind) {
    case "io":
      return "Ошибка чтения или записи файла заметок";
    case "json":
      return "Файл заметок повреждён";
    case "notFound":
      return "Заметка не найдена";
    case "appDataDir":
      return "Не найдена папка данных приложения";
    case "lockPoisoned":
      return "Хранилище заметок недоступно, перезапустите приложение";
    case "invalidResponse":
      return "Некорректный ответ от приложения";
    default:
      return "Неизвестная ошибка";
  }
}
