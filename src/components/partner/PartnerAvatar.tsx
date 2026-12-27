import Image from "next/image";
import type { Technician } from "@/types/kaamigo";

export function PartnerAvatar({ pro }: { pro: Technician }) {
  const photo = pro.application?.photo;
  return photo?.startsWith("data:image/jpeg;base64,") ? (
    <Image
      src={photo}
      width={96}
      height={96}
      className="size-full rounded-full object-cover"
      alt=""
      unoptimized
    />
  ) : (
    <>{pro.avatar_initials}</>
  );
}
