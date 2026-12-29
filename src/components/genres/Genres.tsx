import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";

import "./style.scss";

type GenresProps = {
  data?: Array<number | string> | null;
};

const Genres = ({ data }: GenresProps) => {
  // console.log("data",data);
  const { genres } = useSelector((state: RootState) => state.home);
  // console.log("inside comopo " ,genres);
  return (
    <div className="genres">
      {data?.map((gen) => {
        const genre = genres[String(gen)];
        if (!genre?.name) return; // return if name not present
        return (
          <div key={gen} className="genre">
            {genre.name}
          </div>
        );
      })}
    </div>
  );
};

export default Genres;
