import { buttonClass } from "@/components/site/buttons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function Confirm({
  label,
  title,
  text,
  yes,
  onYes,
  cta = false,
}: {
  label: string;
  title: string;
  text: string;
  yes: string;
  onYes: () => void;
  cta?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger className={buttonClass(cta ? "cta" : "outline")}>
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={buttonClass("outline", "mt-0")}>Go back</AlertDialogCancel>
          <AlertDialogAction className={buttonClass("cta")} onClick={onYes}>
            {yes}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
