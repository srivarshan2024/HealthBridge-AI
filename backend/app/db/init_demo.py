import asyncio

from app.core.logging import configure_logging, get_logger
from app.db.seed import seed_database
from app.db.session import Base, build_engine, build_sessionmaker


async def init_and_seed() -> None:
    configure_logging()
    logger = get_logger("app.db.init_demo")
    engine = build_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = build_sessionmaker(engine)
    async with factory() as session:
        summary = await seed_database(session)
        logger.info("demo_db_ready", summary=summary)
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(init_and_seed())
