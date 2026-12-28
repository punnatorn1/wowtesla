from contextlib import asynccontextmanager
import os
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, Request
import httpx

from .youtube import Results, SearchError, search


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient(timeout=8, limits=httpx.Limits(max_connections=8)) as client:
        app.state.youtube = client
        yield


app = FastAPI(title="Afterglow", lifespan=lifespan)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/search")
async def videos(
    request: Request,
    q: Annotated[str, Query(min_length=1, max_length=120)],
    page: Annotated[str | None, Query(min_length=1, max_length=512)] = None,
) -> Results:
    try:
        return await search(request.app.state.youtube, os.getenv("YOUTUBE_API_KEY", "").strip(), q, page)
    except SearchError as error:
        raise HTTPException(error.status, str(error)) from None
