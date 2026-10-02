import { headers } from "next/headers";

async function getApiStatus() {
  const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  try {
    const res = await fetch(`${base}/health`, { cache: "no-store" });
    if (!res.ok) return "offline";
    const data = await res.json();
    return data.ok ? "online" : "offline";
  } catch {
    return "offline";
  }
}

export default async function Home() {
  headers();
  const apiStatus = await getApiStatus();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
        Terningo
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">
        Next.js website, Node.js API
      </h1>
      <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
        Local starter for a site and backend that will run on AWS.
      </p>
      <p className="mt-8 rounded-lg border border-zinc-200 px-4 py-3 text-sm dark:border-zinc-800">
        API status:{" "}
        <span className="font-medium">{apiStatus}</span>
      </p>
    </main>
  );
}
