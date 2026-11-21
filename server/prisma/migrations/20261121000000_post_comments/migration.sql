-- Bình luận dưới bài đăng của shop (bảng tin)
CREATE TABLE "SellerPostComment" (
    "id" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "content" VARCHAR(500) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerPostComment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SellerPostComment_postId_createdAt_idx" ON "SellerPostComment"("postId", "createdAt");

ALTER TABLE "SellerPostComment" ADD CONSTRAINT "SellerPostComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "SellerPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SellerPostComment" ADD CONSTRAINT "SellerPostComment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
