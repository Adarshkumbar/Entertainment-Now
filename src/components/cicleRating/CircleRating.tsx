import { CircularProgressbar, buildStyles } from "react-circular-progressbar"; // Got components from  this library --->THis component gives progress bar we used in the project to show the  Rating
import "react-circular-progressbar/dist/styles.css";  // this css file also from same library as above used for styling

import "./style.scss";

type CircleRatingProps = {
  rating: number | string;
};

const CircleRating = ({ rating }: CircleRatingProps) => {
  const numericRating = Number(rating) || 0;

  return (
    <div className="circleRating">
      {/* below component is alr defined i.e prebuilt we just imported ⬆ above ...we just pass required props*/}
      <CircularProgressbar
        value={numericRating}
        maxValue={10}
        text={String(rating)}
        styles={buildStyles({
          pathColor:
            numericRating < 5
              ? "red"
              : numericRating < 7
              ? "orange"
              : "green",
        })}
      />
    </div>
  );
};

export default CircleRating;
