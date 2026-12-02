import { NextResponse } from "next/server";

const DEPLOY_VERSION =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.NEXT_PUBLIC_APP_VERSION ||
  "dev";

export function GET() {
  return NextResponse.json(
    { version: DEPLOY_VERSION },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    },
  );
}
