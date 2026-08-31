import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTO_SIZE_BYTES,
} from "@/lib/validations/trainees";

const MIME_TO_EXT: Record<(typeof ALLOWED_PHOTO_MIME_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const uuidSchema = z.string().uuid();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid trainee ID." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: trainee, error: traineeError } = await supabase
    .from("trainees")
    .select("id, branch_id, photo_path")
    .eq("id", id)
    .maybeSingle();

  if (traineeError || !trainee) {
    return NextResponse.json(
      { ok: false, error: "Trainee not found." },
      { status: 404 }
    );
  }

  if (
    profile.role !== "super_admin" &&
    (!profile.branch_id || profile.branch_id !== trainee.branch_id)
  ) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: branch access denied." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Image file is required." },
      { status: 400 }
    );
  }

  const mimeType = file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number];
  if (!ALLOWED_PHOTO_MIME_TYPES.includes(mimeType)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Unsupported image format. Use JPEG, PNG, or WebP.",
      },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_PHOTO_SIZE_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: "Image file must be non-empty and at most 2MB.",
      },
      { status: 400 }
    );
  }

  const ext = MIME_TO_EXT[mimeType];
  const photoPath = `${trainee.branch_id}/${trainee.id}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("trainee-photos")
    .upload(photoPath, buffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json(
      { ok: false, error: uploadError.message },
      { status: 500 }
    );
  }

  if (trainee.photo_path && trainee.photo_path !== photoPath) {
    await supabase.storage
      .from("trainee-photos")
      .remove([trainee.photo_path]);
  }

  const { error: updateError } = await supabase
    .from("trainees")
    .update({ photo_path: photoPath })
    .eq("id", trainee.id);

  if (updateError) {
    return NextResponse.json(
      { ok: false, error: updateError.message },
      { status: 500 }
    );
  }

  const { data: signedData } = await supabase.storage
    .from("trainee-photos")
    .createSignedUrl(photoPath, 3600);

  revalidatePath("/trainees");
  revalidatePath(`/trainees/${trainee.id}`);

  return NextResponse.json({
    ok: true,
    photo_path: photoPath,
    signedUrl: signedData?.signedUrl ?? null,
  });
}
