import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_API_URL || "http://localhost:3001";

export async function POST(req: NextRequest) {
  const token = req.headers.get("Authorization");
  if (!token) {
    return NextResponse.json({ message: "Logged out" }, { status: 200 });
  }
  try {
    const res = await fetch(`${BACKEND}/auth/logout`, {
      method: "POST",
      headers: { Authorization: token },
    });
    const data = await res.json().catch(() => ({ message: "Logged out" }));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: "Logged out" }, { status: 200 });
  }
}
