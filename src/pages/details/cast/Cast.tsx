import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BsCaretLeft, BsCaretRight } from "react-icons/bs";
import { useSelector } from "react-redux";

import "./style.scss";

import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import Img from "../../../components/lazyLoadImage/Img";
import avatar from "../../../assets/avatar.png";
import type { RootState } from "../../../store/store";
import type { TmdbCastMember } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";

type CastProps = {
  data?: TmdbCastMember[] | null;
  loading?: boolean;
};

const Cast = ({ data, loading }: CastProps) => {
  const { url } = useSelector((state: RootState) => state.home);
  const { t } = useI18n();
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [scrollState, setScrollState] = useState({
    left: false,
    right: false,
  });

  const updateScrollState = useCallback(() => {
    const container = listRef.current;
    if (!container) {
      setScrollState({ left: false, right: false });
      return;
    }
    setScrollState({
      left: container.scrollLeft > 1,
      right:
        container.scrollLeft + container.clientWidth <
        container.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    const container = listRef.current;
    updateScrollState();
    if (!container || loading || !data?.length) return undefined;

    window.addEventListener("resize", updateScrollState);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(container);
    }
    return () => {
      window.removeEventListener("resize", updateScrollState);
      observer?.disconnect();
    };
  }, [data, loading, updateScrollState]);

  const navigation = (dir: "left" | "right") => {
    const container = listRef.current;
    if (!container) return;
    const scrollAmount = Math.max(container.clientWidth * 0.8, 220);
    container.scrollBy({
      left: dir === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  const skeleton = () => {
    return (
      <div className="skItem">
        <div className="circle skeleton"></div>
        <div className="row skeleton"></div>
        <div className="row2 skeleton"></div>
      </div>
    );
  };
  return (
    <div className="castSection">
      <ContentWrapper>
        <div className="sectionHeading">{t("details.cast")}</div>
        {!loading ? (
          <>
            {data?.length ? (
              <>
                <button
                  type="button"
                  className="castArrow castArrowLeft"
                  onClick={() => navigation("left")}
                  disabled={!scrollState.left}
                  aria-label={t("details.scrollCastLeft")}
                  aria-controls={listId}
                >
                  <BsCaretLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="castArrow castArrowRight"
                  onClick={() => navigation("right")}
                  disabled={!scrollState.right}
                  aria-label={t("details.scrollCastRight")}
                  aria-controls={listId}
                >
                  <BsCaretRight aria-hidden="true" />
                </button>
              </>
            ) : null}
            <div
              className="listItems"
              id={listId}
              ref={listRef}
              onScroll={updateScrollState}
              role="list"
              aria-label={t("details.cast")}
              tabIndex={0}
            >
              {data?.map((item) => {
                const imgUrl = item.profile_path
                  ? `${String(url.profile)}${item.profile_path}`
                  : avatar;
                return (
                  <div key={item.id} className="listItem" role="listitem">
                    <div className="profileImg">
                      <Img src={imgUrl} />
                    </div>
                    <div className="name">{item.name}</div>
                    <div className="character">{item.character}</div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="castSkeleton">
            {skeleton()}
            {skeleton()}
            {skeleton()}
            {skeleton()}
            {skeleton()}
            {skeleton()}
          </div>
        )}
      </ContentWrapper>
    </div>
  );
};

export default Cast;
