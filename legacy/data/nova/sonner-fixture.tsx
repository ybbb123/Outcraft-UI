import {toast} from "sonner";
export const paired = {
  sonner: ({Toaster},{Button})=><><Button variant="outline" onClick={()=>toast.success("Update published",{description:"This workspace is up to date."})}>Publish update</Button><Toaster position="bottom-center" closeButton/></>,
};
