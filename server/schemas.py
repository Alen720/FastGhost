from pydantic import BaseModel

# ---------- USERS ----------

class UserBase(BaseModel):
    name: str


class UserCreate(UserBase):
    password: str


class ProfileUpdate(BaseModel):
    name: str | None = None
    bio: str | None = None
    links: str | None = None


class User(UserBase):
    id: int
    avatar: str
    bio: str

    class Config:
        from_attributes = True

class LoginData(BaseModel):
    name: str
    password: str
    captcha: str

# ---------- POSTS ----------

class PostBase(BaseModel):
    title: str
    body: str

class PostCreate(PostBase):
    pass

class PostResponse(PostBase):
    id: int
    title: str
    body: str
    image: str
    author_id: int
    author_name: str
    likes_count: int

    class Config:
        from_attributes = True

class PostUpdate(BaseModel):
    title: str
    body: str

# ---------- COMMENTS ----------

class CommentCreate(BaseModel):
    body: str

class CommentResponse(BaseModel):
    id: int
    body: str
    author_id: int
    author_name: str
    post_id: int

    class Config:
        from_attributes = True
