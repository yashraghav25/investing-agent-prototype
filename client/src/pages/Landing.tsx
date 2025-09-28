import { useNavigate } from "react-router-dom";
function Landing() {
  const navigate = useNavigate();
  return (
    <div className=" bg-gray-300 text-slate-800 w-screen h-screen flex flex-col justify-center items-center space-y-4 p-4">
      <div className="text-5xl text-slate-800">The future of intelligent investing is here.</div>
      <div className=" text-lg max-w-xl text-center">
        Macrowise is your personal AI-powered investing agent. Get access to
        real-time data, expert analysis, and personalized recommendations to
        grow your portfolio.
      </div>
      <div><button 
      className="bg-slate-800 text-white px-4 py-2 rounded-lg hover:cursor-pointer"
      onClick={() => {
        navigate("/chat-bot");
      }
    }
      >Get Started</button></div>
    </div>
  );
}

export default Landing;
