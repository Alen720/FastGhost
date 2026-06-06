from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi import FastAPI, HTTPException, Depends, Header, Form
from fastapi import UploadFile, File
from sqlalchemy.orm import Session
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from fastapi import Request
import uvicorn
import shutil
from typing import List
from dotenv import load_dotenv
import os
import requests as http_requests

from models import Base, User, Post, Like, Comment, Follow
from database import engine, session_local
from schemas import (
    UserCreate, User as DbUser,
    LoginData, PostCreate,
    PostResponse, PostUpdate, ProfileUpdate,
    CommentCreate, CommentResponse
)

# создание приложения
app = FastAPI()

# достать апи кеи из .энв а для капчи
load_dotenv()
RECAPTCHA_SECRET = os.getenv("RECAPTCHA_SECRET")

limiter = Limiter(key_func=get_remote_address) # get_remote_address означает что ограничения считаются по IP адресу. То есть каждый IP имеет свой счётчик запросов.
app.state.limiter = limiter #подключаем лимитер к приложению FastAPI чтобы он знал о нём.
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler) #говорим FastAPI что когда лимит превышен нужно вернуть ошибку 429, а не крашнуться. (_rate_limit_exceeded_handler это готовый обработчик из slowapi который автоматически формирует правильный ответ.)

# создание БД
Base.metadata.create_all(bind=engine)

# разрешение на передачу файлов(фото) в браузере
app.mount("/static", StaticFiles(directory="static"), name="static")

origins = [
    "http://127.0.0.1:5500",
    "http://localhost:5500"
]

# мидлвары
app.add_middleware(
    CORSMiddleware, # для подключения фильтра мидлвар
    allow_origins=origins, # кто могут делать запросы к бекенду
    allow_credentials=True, # можно ли отправлять cookies, авторизацию(например токен)
    allow_methods=["*"], # какие http запросы разрешены * значит все
    allow_headers=["*"] # какие заголовки можно отправлять (например Authorization, Content-Type и т.д.)
)

# подключение БД
def get_db():
    db = session_local()
    try:
        yield db
    finally:
        db.close()


# USERS
@app.get("/users/", response_model=List[DbUser])
def users(db: Session = Depends(get_db)):
    return db.query(User).all()

# USER BY ID
@app.get("/users/{user_id}/")
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    posts = db.query(Post).filter(Post.author_id == user_id).all()

    return {
        "id": user.id,
        "name": user.name,
        "avatar": user.avatar,
        "bio": user.bio,
        "links": user.links,
        "posts": [
            {"id": p.id, "title": p.title, "body": p.body, "image": p.image, "likes_count": db.query(Like).filter(Like.post_id == p.id).count()}
            for p in posts
        ]
    }

# REGISTER
@app.post("/users/", response_model=DbUser)
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.name == user.name).first()

    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    db_user = User(name=user.name, password=user.password)

    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    return db_user


# LOGIN
@app.post("/login/")
def login(data: LoginData, db: Session = Depends(get_db)):

    # проверка капчи
    captcha_res = http_requests.post(
        "https://www.google.com/recaptcha/api/siteverify",
        data={
            "secret": RECAPTCHA_SECRET,
            "response": data.captcha
        }
    )
    captcha_data = captcha_res.json()

    if not captcha_data.get("success"):
        raise HTTPException(status_code=400, detail="Captcha failed")

    user = db.query(User).filter(User.name == data.name).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.password != data.password:
        raise HTTPException(status_code=400, detail="Wrong password")

    return {
        "message": "success",
        "user_id": user.id,
        "name": user.name,
        "avatar": user.avatar,
        "bio": user.bio,
        "links": user.links
    }


# POSTS
@app.get("/posts/", response_model=List[PostResponse])
def get_posts(db: Session = Depends(get_db)):
    posts = db.query(Post).all()

    result = []

    for p in posts:
        user = db.query(User).filter(User.id == p.author_id).first()

        likes_count = db.query(Like).filter(Like.post_id == p.id).count()

        result.append({
            "id": p.id,
            "title": p.title,
            "body": p.body,
            "image": p.image,
            "author_id": p.author_id,
            "author_name": user.name if user else "Unknown",
            "likes_count": likes_count
        })

    return result

@app.post("/posts/", response_model=PostResponse)
def create_post(
    title: str = Form(...),
    body: str = Form(...),

    image: UploadFile = File(None),

    db: Session = Depends(get_db),

    user_id: int = Header(..., alias="user-id")
):

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    filename = ""

    # если фото есть
    if image:

        filename = f"{user_id}_{image.filename}"

        filepath = f"static/posts/{filename}"

        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(image.file, buffer)

    new_post = Post(
        title=title,
        body=body,
        image=filename,
        author_id=user.id
    )

    db.add(new_post)

    db.commit()

    db.refresh(new_post)

    return {
        "id": new_post.id,
        "title": new_post.title,
        "body": new_post.body,

        "image": filename,

        "author_id": user.id,
        "author_name": user.name,

        "likes_count": 0
    }


# AVATAR
@app.post("/upload-avatar/")
def upload_avatar(
    file: UploadFile = File(...),
    user_id: int = Header(..., alias="user-id"),
    db: Session = Depends(get_db)
):
    filename = f"{user_id}_{file.filename}"
    filepath = f"static/avatars/{filename}"

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    user = db.query(User).filter(User.id == user_id).first()
    user.avatar = filename

    db.commit()

    return {"avatar": filename}


# PROFILE
@app.put("/profile/")
def update_profile(
    data: ProfileUpdate,
    user_id: int = Header(..., alias="user-id"),
    db: Session = Depends(get_db)
):

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if data.name is not None:
        user.name = data.name

    if data.bio is not None:
        user.bio = data.bio

    if data.links is not None:
        user.links = data.links

    db.commit()

    return {
        "message": "updated",
        "name": user.name,
        "bio": user.bio,
        "links": user.links
    }


# LIKE SYSTEM
@app.post("/posts/{post_id}/like/")
def like_post(
    post_id: int,
    user_id: int = Header(..., alias="user-id"),
    db: Session = Depends(get_db)
):
    existing_like = db.query(Like).filter(
        Like.user_id == user_id,
        Like.post_id == post_id
    ).first()

    # если уже есть лайк от этого пользователя на этот пост, то удаляем его
    if existing_like:
        db.delete(existing_like)
        db.commit()
        return {"message": "unliked"}
    
    # если нет лайка, то ставим его
    new_like = Like(user_id=user_id, post_id=post_id)

    db.add(new_like)
    db.commit()

    return {"message": "liked"}


#  КОММЕНТЫ
@app.get("/posts/{post_id}/comments/", response_model=List[CommentResponse])
def get_comments(post_id: int, db: Session = Depends(get_db)):
    comments = db.query(Comment).filter(Comment.post_id == post_id).all()

    result = []

    for c in comments:
        user = db.query(User).filter(User.id == c.author_id).first()
        result.append({
            "id": c.id,
            "body": c.body,
            "author_id": c.author_id,
            "author_name": user.name if user else "Unknown",
            "post_id": c.post_id
        })

    return result


@app.post("/posts/{post_id}/comments/", response_model=CommentResponse)
def create_comment(
    post_id: int,
    data: CommentCreate,
    user_id: int = Header(..., alias="user-id"),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    post = db.query(Post).filter(Post.id == post_id).first()

    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    comment = Comment(body=data.body, author_id=user_id, post_id=post_id)

    db.add(comment)
    db.commit()
    db.refresh(comment)

    return {
        "id": comment.id,
        "body": comment.body,
        "author_id": comment.author_id,
        "author_name": user.name,
        "post_id": comment.post_id
    }

# FOLLOW
@app.post("/users/{user_id}/follow/")
def follow_user(
    user_id: int,
    follower_id: int = Header(..., alias="user-id"),
    db: Session = Depends(get_db)
):
    # нельзя подписаться на себя
    if user_id == follower_id:
        raise HTTPException(status_code=400, detail="Cannot follow yourself")

    existing = db.query(Follow).filter(
        Follow.follower_id == follower_id,
        Follow.following_id == user_id
    ).first()

    if existing:
        db.delete(existing)
        db.commit()
        return {"message": "unfollowed"}

    follow = Follow(follower_id=follower_id, following_id=user_id)
    db.add(follow)
    db.commit()

    return {"message": "followed"}


@app.get("/users/{user_id}/follow-status/")
def follow_status(
    user_id: int,
    follower_id: int = Header(..., alias="user-id"),
    db: Session = Depends(get_db)
):
    existing = db.query(Follow).filter(
        Follow.follower_id == follower_id,
        Follow.following_id == user_id
    ).first()

    followers_count = db.query(Follow).filter(
        Follow.following_id == user_id
    ).count()

    return {
        "is_following": existing is not None,
        "followers_count": followers_count
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
