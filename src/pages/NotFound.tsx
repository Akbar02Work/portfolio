import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { NotFoundView } from "@/components/NotFoundView";
import { PageSeo } from "@/components/PageSeo";
import { useI18n } from "@/i18n/useI18n";

const NotFound = () => {
  const { pathname } = useLocation();
  const { t } = useI18n();
  useEffect(() => { if (import.meta.env.DEV) console.error("404 Error:", pathname); }, [pathname]);
  return (
    <MainLayout variant="detail" className="bg-background text-gray-900 dark:text-white" showFooter={false}>
      <PageSeo title={t.seo.pageNotFound} noIndex />
      <NotFoundView scrollTo="home" />
    </MainLayout>
  );
};

export default NotFound;
