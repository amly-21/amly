import Storefront from "../../components/Storefront";
import { dictionaries } from "../../i18n/locale";
import Contact from "./Contact";

export const dynamic = "force-dynamic";
const { title, description } = dictionaries.fr.contact;
export const metadata = { title, description };

export default function ContactPage() {
  return (
    <Storefront initialProducts={null}>
      <Contact />
    </Storefront>
  );
}
