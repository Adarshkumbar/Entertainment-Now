import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.scss";
import { store } from "./store/store";
import { Provider } from "react-redux";
import { AuthProvider } from "./context/AuthContext";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found");
}

ReactDOM.createRoot(rootElement).render(
  <Provider store={store}>
    <AuthProvider>
      <App />
    </AuthProvider>
  </Provider>
);
