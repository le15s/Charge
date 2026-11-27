import Breadcrumbs from "@/components/Breadcrumbs";
import { humanize } from "@/lib/utils/textConverter";

const PageHeader = ({ title }: { title: string }) => {
  return (
    <section>
      <div className="container">
        <div className="border-b border-border pb-8 pt-12 dark:border-darkmode-border">
          <h1>{humanize(title)}</h1>
          <Breadcrumbs className="mt-5" />
        </div>
      </div>
    </section>
  );
};

export default PageHeader;
