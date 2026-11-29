// 画像を最大1MBまで受け取り、PostgreSQLへ保存します。
import { NextFunction, raw, Request, Response, Router } from "express";
import { isPayloadTooLargeError } from "../lib/payload-too-large";
import { prisma } from "../lib/prisma";
import { parseId } from "../validation/parse-id";

const router = Router();

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

function getImageContentType(req: Request): string | null {
  const contentType = req
    .header("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (!contentType || !allowedImageTypes.includes(contentType)) {
    return null;
  }

  return contentType;
}

function hasImageData(body: unknown): body is Buffer {
  return Buffer.isBuffer(body) && body.length > 0;
}

router.put(
  "/profile/:id/image",
  raw({
    type: allowedImageTypes,
    limit: "1mb",
  }),
  async (req: Request, res: Response) => {
    try {
      const id = parseId(req.params.id);

      if (id === null) {
        res.status(400).json({
          error: "プロフィールIDが正しくありません",
        });
        return;
      }

      const contentType = getImageContentType(req);

      if (!contentType) {
        res.status(400).json({
          error: "JPEG、PNG、WebPの画像を選択してください",
        });
        return;
      }

      if (!hasImageData(req.body)) {
        res.status(400).json({
          error: "画像データがありません",
        });
        return;
      }

      const profile = await prisma.profile.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!profile) {
        res.status(404).json({
          error: "プロフィールが見つかりません",
        });
        return;
      }

      const updatedProfile = await prisma.profile.update({
        where: { id },
        data: {
          imageData: new Uint8Array(req.body),
          imageMimeType: contentType,
        },
        select: {
          id: true,
          imageMimeType: true,
          updatedAt: true,
        },
      });

      res.status(200).json(updatedProfile);
    } catch (error) {
      console.error("プロフィール画像更新エラー:", error);

      res.status(500).json({
        error: "プロフィール画像の更新に失敗しました",
      });
    }
  },
);

router.put(
  "/works/:id/image",
  raw({
    type: allowedImageTypes,
    limit: "1mb",
  }),
  async (req: Request, res: Response) => {
    try {
      const id = parseId(req.params.id);

      if (id === null) {
        res.status(400).json({
          error: "実績IDが正しくありません",
        });
        return;
      }

      const contentType = getImageContentType(req);

      if (!contentType) {
        res.status(400).json({
          error: "JPEG、PNG、WebPの画像を選択してください",
        });
        return;
      }

      if (!hasImageData(req.body)) {
        res.status(400).json({
          error: "画像データがありません",
        });
        return;
      }

      const work = await prisma.work.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!work) {
        res.status(404).json({
          error: "実績が見つかりません",
        });
        return;
      }

      const updatedWork = await prisma.work.update({
        where: { id },
        data: {
          imageData: new Uint8Array(req.body),
          imageMimeType: contentType,
        },
        select: {
          id: true,
          imageMimeType: true,
          updatedAt: true,
        },
      });

      res.status(200).json(updatedWork);
    } catch (error) {
      console.error("作品画像更新エラー:", error);

      res.status(500).json({
        error: "作品画像の更新に失敗しました",
      });
    }
  },
);

// 画像が1MBを超えると、raw() がエラーを出し、上の処理までたどり着かない。
// Express の標準の処理だと HTML で返すため、ほかと同じ { error } の形で返す。
// （引数が4つの関数は、Express ではエラーを受け取る処理として扱われる）
router.use(
  (error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (isPayloadTooLargeError(error)) {
      res.status(413).json({
        error: "画像サイズは1MB以下にしてください",
      });
      return;
    }

    next(error);
  },
);

export default router;
