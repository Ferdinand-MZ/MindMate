import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_API_URL || "http://localhost:3001";

export async function GET(req: NextRequest) {
  const token = req.headers.get("Authorization");
  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const qs = req.nextUrl.searchParams.toString();
  try {
    const res = await fetch(
      `${BACKEND}/api/ml/recommendations${qs ? `?${qs}` : ""}`,
      {
        headers: { Authorization: token },
        cache: "no-store",
      }
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { message: "Gagal memuat rekomendasi." },
      { status: 503 }
    );
  }
}
