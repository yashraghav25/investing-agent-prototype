import { useNavigate } from "react-router-dom";
import Header from "../components/Header";
function Landing() {
  const navigate = useNavigate();
  return (
    <div className="w-screen h-screen flex flex-col">
      <Header showSignIn />
      <div className="w-screen h-screen flex flex-col justify-center items-center space-y-8 p-8 bg-gradient-to-br from-gray-200 via-gray-300 to-gray-500">
        <div className="text-5xl font-bold text-gray-900 drop-shadow-lg">
          The future of intelligent investing is here.
        </div>
        <div className="text-lg max-w-xl text-center text-gray-800 font-normal">
          Macrowise is your personal AI-powered investing agent. Get access to
          real-time data, expert analysis, and personalized recommendations to
          grow your portfolio.
        </div>
        <div>
          <button
            className="bg-gray-800 hover:bg-gray-900 text-white font-semibold px-8 py-3 rounded-xl shadow-lg transition-all duration-200 hover:cursor-pointer"
            onClick={() => {
              navigate("/chat-bot");
            }}
          >
            Get Started
          </button>
        </div>
      </div>
    </div>
  );
}

export default Landing;
