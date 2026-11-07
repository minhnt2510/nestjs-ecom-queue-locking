-- UC16: đánh giá kèm hình ảnh
ALTER TABLE "Review" ADD COLUMN "images" TEXT[] DEFAULT ARRAY[]::TEXT[];
