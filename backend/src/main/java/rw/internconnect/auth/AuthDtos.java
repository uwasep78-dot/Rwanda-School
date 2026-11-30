package rw.internconnect.auth;
import jakarta.validation.constraints.*;
public class AuthDtos {
    public record RegisterStudentRequest(
        @NotBlank @Size(min=2,max=100) String fullName,
        @NotBlank @Email String email,
        @NotBlank @Size(min=7,max=20) String phone,
        @NotBlank @Size(min=8,max=72) String password) {}
    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}
    public record UserResponse(String id, String fullName, String email, String phone, String role) {}
    public record AuthResponse(String token, UserResponse user) {}
}
