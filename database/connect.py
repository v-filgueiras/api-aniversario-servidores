import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

load_dotenv()

# A URL de conexao NUNCA deve ficar no codigo. Configure a variavel de
# ambiente DATABASE_URL (no .env local, ou nas config vars do host/Railway/etc).
# Formato: postgresql://usuario:senha@host:porta/postgres?sslmode=require
DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL nao definida. Configure a variavel de ambiente "
        "com a string de conexao do Postgres (troque a senha antiga antes, "
        "ela foi exposta no historico do git)."
    )

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,  # Testa a conexão antes de usar para evitar desconexões
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()