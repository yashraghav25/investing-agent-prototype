import React, { createContext, useContext } from "react";
import { AuthProvider as BaseAuthProvider, useAuth } from "../hooks/useAuth";

export const AuthProvider = BaseAuthProvider;
export const useAuthContext = useAuth;
