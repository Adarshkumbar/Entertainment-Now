import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";

import "./signup.scss";
import csm from "../../gifs/csm power.gif";
import { firebaseAuth } from "../../utils/firebaseConfig";
import { getAuthErrorMessage } from "../../utils/authErrors";
import { useAuth } from "../../context/AuthContext";

function Login() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/mylist";

  const [formValues, setFormValues] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) navigate(redirectTo, { replace: true });
  }, [user, redirectTo, navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleLogIn = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(
        firebaseAuth,
        formValues.email,
        formValues.password
      );
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="content-nice">
      <div className="container" style={{ overflow: "hidden" }}>
        <img src={csm} alt="" />
      </div>
      <div className="content">
        <button className="authHomeBtn" onClick={() => navigate("/")}>
          Go Home
        </button>
        <div className="signUp">Login</div>
        <h2>Login to add movies to your list</h2>

        <div className="forForm">
          <form className="form" onSubmit={handleLogIn}>
            <input
              type="email"
              name="email"
              placeholder="Email Id"
              autoComplete="email"
              required
              value={formValues.email}
              onChange={handleChange}
            />
            <input
              type="password"
              name="password"
              placeholder="Password"
              autoComplete="current-password"
              required
              value={formValues.password}
              onChange={handleChange}
            />
            {error && (
              <p className="authError" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={submitting}>
              {submitting ? "Logging in..." : "Login"}
            </button>
            <p className="authSwitch">
              No account? <Link to="/signup">Sign up</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Login;
