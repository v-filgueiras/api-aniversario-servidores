import sys

from database.connect import SessionLocal
from services.birthday_service import send_daily_birthdays


def main():
    db = SessionLocal()
    try:
        result = send_daily_birthdays(db)
    finally:
        db.close()

    print(f"Resultado do envio: {result}")

    # Falha no envio deixa a execucao vermelha no GitHub Actions
    return 1 if result["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())
