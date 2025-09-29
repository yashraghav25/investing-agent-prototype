import React from "react";
import { FcGoogle } from "react-icons/fc";
interface GoogleButtonProps {
  onClick: () => void;
  text?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

const GoogleButton: React.FC<GoogleButtonProps> = ({
  onClick,
  text = "Sign in with Google",
  icon,
  disabled = false,
}) => (
  <button
    onClick={onClick}
    className="flex items-center justify-center w-full bg-white border border-gray-300 rounded py-2 px-4 shadow hover:bg-gray-50 transition-all duration-150 mb-2 hover:cursor-pointer"
    style={{ minHeight: 44 }}
    disabled={disabled}
  >
    {icon ? (
      icon
    ) : (
      <span style={{ marginRight: 8 }}>
        <FcGoogle size={20} />
      </span>
    )}
    <span className="text-gray-800 font-medium">{text}</span>
  </button>
);

export default GoogleButton;
