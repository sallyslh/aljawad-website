from pydantic import BaseModel, ConfigDict


class StaffOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    role: str


class LoginRequest(BaseModel):
    staff_id: int
    pin: str


class LoginResponse(BaseModel):
    access_token: str
    staff: StaffOut
