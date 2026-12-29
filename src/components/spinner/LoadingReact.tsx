import HashLoader from "react-spinners/HashLoader";

function LoadingReact() {
  const color = "#8b13b0";
  return (
    <div
      className="sweet-loading"
      style={{
        position: "fixed",
        left: "50%",
        top: "50%",
        transform: "translate(-50% , -50%)",
      }}
    >
      <HashLoader color={color} loading size={150} />
    </div>
  );
}

export default LoadingReact;
