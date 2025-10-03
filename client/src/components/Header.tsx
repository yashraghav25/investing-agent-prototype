import { useState } from "react";
import { useAuthContext } from "./AuthProvider";
import { useNavigate } from "react-router-dom";

function Header({ showSignIn = false }: { showSignIn?: boolean }) {
  const { user, logout } = useAuthContext();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const email = user?.email || "";

  return (
    <div className="relative p-4 sm:p-6 border-b border-gray-300 bg-gray-100/80 shadow-md flex items-center justify-center w-full">
      {/* Left Logo */}
      <button
        className="absolute left-4 sm:left-6 text-2xl sm:text-3xl font-bold text-gray-900 hover:cursor-pointer"
        onClick={() => navigate("/landing")}
      >
        Macrowise
      </button>

      {/* Center Text */}
      <div className="text-center text-base sm:text-lg text-gray-800 px-4">
        Your AI-powered investing assistant
      </div>

      {/* Right Side (Profile / Sign In) */}
      <div className="absolute right-4 sm:right-6">
        {user ? (
          <div className="relative">
            <button
              className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gray-300 focus:outline-none hover:cursor-pointer"
              onClick={() => setDropdownOpen((open) => !open)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6 sm:w-7 sm:h-7 text-gray-700"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 9A3.75 3.75 0 1 1 8.25 9a3.75 3.75 0 0 1 7.5 0zM4.5 19.5a7.5 7.5 0 0 1 15 0v.75A2.25 2.25 0 0 1 17.25 22.5h-10.5A2.25 2.25 0 0 1 4.5 20.25v-.75z"
                />
              </svg>
            </button>

            {dropdownOpen && (
              <div
                className="absolute right-0 mt-2 w-48 sm:w-56 min-w-[160px] bg-white border border-gray-300 rounded shadow-lg z-50 p-3 sm:p-4 text-gray-900"
                style={{ wordBreak: "break-all" }}
              >
                <div className="font-semibold mb-2 text-sm sm:text-base">
                  Profile
                </div>
                <div
                  className="text-xs sm:text-sm break-all max-h-16 overflow-auto"
                  title={email}
                >
                  {email}
                </div>
                <button
                  className="mt-3 sm:mt-4 w-full bg-gray-800 hover:bg-gray-900 text-white font-semibold text-sm sm:text-base py-1.5 sm:py-2 rounded transition-all duration-200 hover:cursor-pointer"
                  onClick={async () => {
                    await logout();
                    navigate("/landing");
                  }}
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        ) : showSignIn ? (
          <button
            className="bg-gray-800 hover:bg-gray-900 text-white font-semibold text-sm sm:text-base px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl transition-all duration-200 shadow-lg hover:cursor-pointer"
            onClick={() => navigate("/auth")}
          >
            Sign In
          </button>
        ) : (
          <div className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gray-300">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-6 h-6 sm:w-7 sm:h-7 text-gray-700"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 9A3.75 3.75 0 1 1 8.25 9a3.75 3.75 0 0 1 7.5 0zM4.5 19.5a7.5 7.5 0 0 1 15 0v.75A2.25 2.25 0 0 1 17.25 22.5h-10.5A2.25 2.25 0 0 1 4.5 20.25v-.75z"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

export default Header;
