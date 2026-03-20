import ReadOnlyTipTap from "@/components/editor/ReadOnlyTipTap";
import { createSupabaseAnonClient } from "@/lib/supabase/admin";

export default async function SharePage({
  params,
}: {
  params: { token: string };
}) {
  const supabase = createSupabaseAnonClient();
  const { data: link, error } = await supabase
    .from("notebook_share_links")
    .select("doc_json,expires_at")
    .eq("token", params.token)
    .maybeSingle();

  if (error || !link) {
    return (
      <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
        <h1 className="font-serif text-3xl tracking-tight">Shared Nest Note</h1>
        <p className="mt-2 text-sm text-muted">
          This link is invalid or has expired.
        </p>
      </div>
    );
  }

  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
      <h1 className="font-serif text-3xl tracking-tight">Shared Nest Note</h1>
      <p className="mt-1 text-sm text-muted">Read-only snapshot.</p>

      <div className="mt-6">
        <ReadOnlyTipTap docJson={link.doc_json} />
      </div>
    </div>
  );
}

