package rw.internconnect.internship;
import jakarta.validation.constraints.NotBlank;
public class InternshipDtos {
    public record CreateRequest(@NotBlank String title,@NotBlank String companyName,
      @NotBlank String description,@NotBlank String programme,@NotBlank String location,String requirements) {}
    public record Response(String id,String title,String companyName,String description,
      String programme,String location,String requirements,String status,String createdAt) {}
}
