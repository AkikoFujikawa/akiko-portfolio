"use server";

import { revalidatePath, updateTag } from "next/cache";
import { adminApiFetch } from "@/lib/admin-api";
import {
  AdminInputError,
  IMAGE_TOO_LARGE_MESSAGE,
  toAdminErrorMessage,
  type AdminActionResult,
} from "@/lib/admin-action-result";
import { PORTFOLIO_CACHE_TAG } from "@/lib/portfolio-cache";
import {
  assertMaximumLength,
  parseContactRead,
  parseDisplayOrder,
  parsePositiveId,
  parseTechnologies,
  validateOptionalHttpUrl,
} from "@/lib/admin-form-validation";
import { requireAdmin } from "@/lib/require-admin";

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const maximumImageSize = 1024 * 1024;

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

// 管理画面で更新したあと、公開画面のキャッシュ（データ・画像）をすぐに捨てる。
// updateTag は、次のアクセスで古いデータを見せずに最新を取りに行く。
function revalidatePortfolio(): void {
  updateTag(PORTFOLIO_CACHE_TAG);
  revalidatePath("/admin");
  revalidatePath("/");
}

// 管理画面の保存処理に共通する流れ。
// 1. 管理者か確認する（違えば 404。ここはエラー画面にしてよいので try の外に置く）
// 2. 保存する。失敗したら投げずに「失敗」の結果を返し、フォームの近くに表示する
// 3. 成功したら、公開画面のキャッシュを作り直して「成功」の結果を返す
async function runAdminAction(
  successMessage: string,
  save: () => Promise<void>,
): Promise<AdminActionResult> {
  await requireAdmin();

  try {
    await save();
  } catch (error) {
    // 入力の誤り以外は、原因を追えるようログに残す（画面には内部の理由を出さない）
    if (!(error instanceof AdminInputError)) {
      console.error("管理画面の保存に失敗しました:", error);
    }

    return { status: "error", message: toAdminErrorMessage(error) };
  }

  revalidatePortfolio();

  return { status: "success", message: successMessage };
}

// お問い合わせの既読・未読を切り替える
// 公開画面には関係しないので、管理画面だけを更新する
export async function updateContactRead(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = parsePositiveId(formData.get("id"), "お問い合わせ");
  const isRead = parseContactRead(formData.get("isRead"));

  await adminApiFetch(`/api/admin/contacts/${id}/read`, {
    method: "PATCH",
    body: JSON.stringify({ isRead }),
  });

  revalidatePath("/admin");
}

function validateImage(value: FormDataEntryValue | null, label: string): File {
  if (!(value instanceof File) || value.size === 0) {
    throw new AdminInputError(`${label}を選択してください`);
  }

  if (!allowedImageTypes.includes(value.type)) {
    throw new AdminInputError("JPEG、PNG、WebPの画像を選択してください");
  }

  if (value.size > maximumImageSize) {
    throw new AdminInputError(IMAGE_TOO_LARGE_MESSAGE);
  }

  return value;
}

function parseWorkForm(formData: FormData) {
  const title = text(formData, "title");
  const description = text(formData, "description");
  const technologies = parseTechnologies(text(formData, "technologies"));
  const githubUrl = validateOptionalHttpUrl(
    text(formData, "githubUrl"),
    "GitHub URL",
  );
  const demoUrl = validateOptionalHttpUrl(text(formData, "demoUrl"), "デモURL");
  const displayOrder = parseDisplayOrder(formData.get("displayOrder"));

  if (!title || !description) {
    throw new AdminInputError("タイトル、説明、使用技術は必須です");
  }

  assertMaximumLength(title, "タイトル", 100);
  assertMaximumLength(description, "説明", 2000);

  return {
    title,
    description,
    technologies,
    githubUrl: githubUrl || null,
    demoUrl: demoUrl || null,
    displayOrder,
  };
}

function parseSkillForm(formData: FormData) {
  const name = text(formData, "name");
  const description = text(formData, "description");
  const category = text(formData, "category");
  const displayOrder = parseDisplayOrder(formData.get("displayOrder"));

  if (!name) {
    throw new AdminInputError("スキル名は必須です");
  }

  assertMaximumLength(name, "スキル名", 100);
  assertMaximumLength(description, "説明", 500);
  assertMaximumLength(category, "カテゴリー", 100);

  return {
    name,
    description: description || null,
    category: category || null,
    displayOrder,
  };
}

// useActionState から呼ぶため、1つ目の引数に前回の結果を受け取る（ここでは使わない）
export async function updateProfile(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("プロフィールを保存しました", async () => {
    const id = parsePositiveId(formData.get("id"), "プロフィール");
    const name = text(formData, "name");
    const nameJa = text(formData, "nameJa");
    const headline = text(formData, "headline");
    const bio = text(formData, "bio");
    const location = text(formData, "location");

    if (!name || !headline || !bio) {
      throw new AdminInputError("英語名、見出し、自己紹介は必須です");
    }

    assertMaximumLength(name, "英語名", 100);
    assertMaximumLength(nameJa, "日本語名", 100);
    assertMaximumLength(headline, "見出し", 200);
    assertMaximumLength(bio, "自己紹介", 2000);
    assertMaximumLength(location, "地域", 100);

    await adminApiFetch(`/api/admin/profile/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        name,
        nameJa: nameJa || null,
        headline,
        bio,
        location: location || null,
      }),
    });
  });
}

export async function createWork(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("実績を追加しました", async () => {
    await adminApiFetch("/api/admin/works", {
      method: "POST",
      body: JSON.stringify(parseWorkForm(formData)),
    });
  });
}

export async function updateWork(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("実績を保存しました", async () => {
    const id = parsePositiveId(formData.get("id"), "実績");

    await adminApiFetch(`/api/admin/works/${id}`, {
      method: "PUT",
      body: JSON.stringify(parseWorkForm(formData)),
    });
  });
}

export async function deleteWork(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("実績を削除しました", async () => {
    const id = parsePositiveId(formData.get("id"), "実績");

    await adminApiFetch(`/api/admin/works/${id}`, {
      method: "DELETE",
    });
  });
}

export async function createSkill(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("スキルを追加しました", async () => {
    await adminApiFetch("/api/admin/skills", {
      method: "POST",
      body: JSON.stringify(parseSkillForm(formData)),
    });
  });
}

export async function updateSkill(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("スキルを保存しました", async () => {
    const id = parsePositiveId(formData.get("id"), "スキル");

    await adminApiFetch(`/api/admin/skills/${id}`, {
      method: "PUT",
      body: JSON.stringify(parseSkillForm(formData)),
    });
  });
}

export async function deleteSkill(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("スキルを削除しました", async () => {
    const id = parsePositiveId(formData.get("id"), "スキル");

    await adminApiFetch(`/api/admin/skills/${id}`, {
      method: "DELETE",
    });
  });
}

export async function updateProfileImage(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("プロフィール画像を更新しました", async () => {
    const id = parsePositiveId(formData.get("id"), "プロフィール");
    const image = validateImage(formData.get("image"), "プロフィール画像");

    await adminApiFetch(`/api/admin/profile/${id}/image`, {
      method: "PUT",
      headers: {
        "Content-Type": image.type,
      },
      body: await image.arrayBuffer(),
    });
  });
}

export async function updateWorkImage(
  _previousResult: AdminActionResult,
  formData: FormData,
): Promise<AdminActionResult> {
  return runAdminAction("作品画像を更新しました", async () => {
    const id = parsePositiveId(formData.get("id"), "実績");
    const image = validateImage(formData.get("image"), "作品画像");

    await adminApiFetch(`/api/admin/works/${id}/image`, {
      method: "PUT",
      headers: {
        "Content-Type": image.type,
      },
      body: await image.arrayBuffer(),
    });
  });
}
